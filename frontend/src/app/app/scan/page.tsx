'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import {
  ArrowLeft,
  Camera,
  Image as ImageIcon,
  Flashlight,
  FlashlightOff,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import jsQR from 'jsqr';

interface DecodedUpi {
  upi: string;
  name: string;
  amount?: string;
}

function parseUpiPayload(raw: string): DecodedUpi | null {
  const trimmed = raw.trim();
  if (!trimmed.toLowerCase().startsWith('upi://pay')) {
    return null;
  }

  try {
    const queryIndex = trimmed.indexOf('?');
    if (queryIndex === -1) return null;
    const queryStr = trimmed.slice(queryIndex + 1);
    const params = new URLSearchParams(queryStr);
    const pa = params.get('pa')?.trim();
    if (!pa || !pa.includes('@')) return null;

    const rawPn = params.get('pn') || pa.split('@')[0];
    let decodedName = rawPn;
    try {
      decodedName = decodeURIComponent(rawPn.replace(/\+/g, ' '));
    } catch {
      decodedName = rawPn.replace(/\+/g, ' ');
    }

    const am = params.get('am')?.trim();
    return {
      upi: pa,
      name: decodedName || pa,
      amount: am && Number(am) > 0 ? am : undefined,
    };
  } catch {
    return null;
  }
}

export default function ScanPage() {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const navigatedRef = useRef(false);

  const [hasPermission, setHasPermission] = useState(false);
  const [flashOn, setFlashOn] = useState(false);
  const [decoded, setDecoded] = useState<DecodedUpi | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleDecodedUpi = useCallback(
    (payload: DecodedUpi) => {
      if (navigatedRef.current) return;
      navigatedRef.current = true;
      setErrorMsg(null);
      setDecoded(payload);

      const params = new URLSearchParams({
        upi: payload.upi,
        name: payload.name,
      });
      if (payload.amount) {
        params.set('am', payload.amount);
      }

      setTimeout(() => {
        router.push(`/app/pay?${params.toString()}`);
      }, 650);
    },
    [router]
  );

  // Initialize live camera + continuous jsQR frame scanning
  useEffect(() => {
    let activeStream: MediaStream | null = null;
    let scanTimer: ReturnType<typeof setInterval> | null = null;
    let cancelled = false;

    const initCamera = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) return;
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        activeStream = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          setHasPermission(true);
        }

        scanTimer = setInterval(() => {
          if (navigatedRef.current) return;
          const video = videoRef.current;
          const canvas = canvasRef.current;
          if (!video || !canvas || video.readyState < 2) return;

          const width = video.videoWidth;
          const height = video.videoHeight;
          if (!width || !height) return;

          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (!ctx) return;

          ctx.drawImage(video, 0, 0, width, height);
          const imageData = ctx.getImageData(0, 0, width, height);
          const code = jsQR(imageData.data, width, height, {
            inversionAttempts: 'dontInvert',
          });

          if (code?.data) {
            const parsed = parseUpiPayload(code.data);
            if (parsed) {
              handleDecodedUpi(parsed);
            }
          }
        }, 200);
      } catch {
        setHasPermission(false);
      }
    };

    initCamera();

    return () => {
      cancelled = true;
      if (scanTimer) clearInterval(scanTimer);
      if (activeStream) {
        activeStream.getTracks().forEach((track) => track.stop());
      }
    };
  }, [handleDecodedUpi]);

  const toggleFlash = async () => {
    if (!videoRef.current?.srcObject) {
      setFlashOn((prev) => !prev);
      return;
    }
    const track = (videoRef.current.srcObject as MediaStream).getVideoTracks()[0];
    try {
      const constraints = {
        advanced: [{ torch: !flashOn }],
      } as unknown as MediaTrackConstraints;
      await track.applyConstraints(constraints);
      setFlashOn((prev) => !prev);
    } catch {
      setFlashOn((prev) => !prev);
    }
  };

  const handleGalleryUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorMsg(null);
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      try {
        const offscreen = document.createElement('canvas');
        const maxDim = 1200;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        offscreen.width = w;
        offscreen.height = h;

        const ctx = offscreen.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          setErrorMsg('Unable to process image in this browser.');
          return;
        }

        ctx.drawImage(img, 0, 0, w, h);
        const imageData = ctx.getImageData(0, 0, w, h);
        const code = jsQR(imageData.data, w, h, {
          inversionAttempts: 'attemptBoth',
        });

        if (!code?.data) {
          setErrorMsg('No QR code detected in the selected image. Please upload a clear UPI QR screenshot or photo.');
          return;
        }

        const parsed = parseUpiPayload(code.data);
        if (!parsed) {
          setErrorMsg('QR code detected, but it is not a valid UPI payment QR (upi://pay?pa=...).');
          return;
        }

        handleDecodedUpi(parsed);
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      setErrorMsg('Could not load the selected image file.');
    };

    img.src = objectUrl;
  };

  return (
    <div className="flex-1 flex flex-col bg-obsidian text-white pb-6 min-h-screen">
      {/* Hidden canvas for live camera frame decoding */}
      <canvas ref={canvasRef} className="hidden" />
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleGalleryUpload}
        className="hidden"
        aria-label="Upload QR image from gallery"
      />

      {/* Header */}
      <header className="px-5 py-4 flex items-center justify-between border-b border-white/10">
        <button
          type="button"
          onClick={() => router.back()}
          className="p-2 rounded-full hover:bg-white/10 transition-colors"
          aria-label="Back"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h1 className="text-base font-semibold">Scan Any UPI QR</h1>
        <button
          type="button"
          onClick={toggleFlash}
          className="p-2 rounded-full hover:bg-white/10 transition-colors"
          aria-label="Toggle Flashlight"
        >
          {flashOn ? (
            <Flashlight className="h-5 w-5 text-amber-300" />
          ) : (
            <FlashlightOff className="h-5 w-5 text-slate-300" />
          )}
        </button>
      </header>

      {/* Viewfinder */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-8">
        <div className="relative w-64 h-64 rounded-3xl bg-slate-900/90 border border-white/10 flex items-center justify-center overflow-hidden">
          {hasPermission ? (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="absolute inset-0 w-full h-full object-cover"
            />
          ) : (
            <div className="flex flex-col items-center gap-3 text-slate-400">
              <Camera className="h-12 w-12 text-slate-500" />
              <p className="text-xs text-center px-6">
                Camera permission unavailable — upload a UPI QR screenshot from Gallery below
              </p>
            </div>
          )}

          {/* Emerald Viewfinder Corner Brackets */}
          <span className="absolute top-4 left-4 w-8 h-8 border-t-4 border-l-4 border-emerald rounded-tl-xl" />
          <span className="absolute top-4 right-4 w-8 h-8 border-t-4 border-r-4 border-emerald rounded-tr-xl" />
          <span className="absolute bottom-4 left-4 w-8 h-8 border-b-4 border-l-4 border-emerald rounded-bl-xl" />
          <span className="absolute bottom-4 right-4 w-8 h-8 border-b-4 border-r-4 border-emerald rounded-br-xl" />

          {/* Animated scan line */}
          <div className="absolute inset-x-6 top-1/2 h-0.5 bg-emerald/80 shadow-[0_0_12px_#10B981] animate-pulse" />
        </div>

        <div className="mt-5 flex items-center gap-2 text-xs text-emerald-300 bg-emerald/10 border border-emerald/20 px-3 py-1.5 rounded-full">
          <ShieldCheck className="h-4 w-4 text-emerald" />
          <span>AI Pre-Settlement Verification Active</span>
        </div>

        {/* Decoded Verified Toast / Card */}
        {decoded && (
          <div className="mt-5 w-full rounded-2xl bg-emerald-soft border border-emerald-border p-3.5 text-emerald-950 flex items-center gap-3 animate-in fade-in duration-150">
            <CheckCircle2 className="h-5 w-5 text-emerald flex-shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold truncate">{decoded.name}</p>
              <p className="text-[11px] font-mono text-emerald-800 truncate">{decoded.upi}</p>
            </div>
            <span className="text-[11px] font-semibold text-emerald flex-shrink-0">Verified</span>
          </div>
        )}

        {/* Error Toast */}
        {errorMsg && (
          <div className="mt-5 w-full rounded-2xl bg-crimson-soft border border-crimson-border p-3.5 text-red-900 flex items-start gap-2.5">
            <AlertCircle className="h-4 w-4 text-crimson flex-shrink-0 mt-0.5" />
            <p className="text-xs leading-relaxed">{errorMsg}</p>
          </div>
        )}

        {/* Upload QR from Gallery */}
        <div className="mt-8 w-full">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full py-3.5 rounded-2xl border border-white/15 bg-white/10 hover:bg-white/15 text-sm font-semibold text-white flex items-center justify-center gap-2 transition-colors"
          >
            <ImageIcon className="h-4 w-4 text-emerald" />
            Upload QR from Gallery
          </button>
        </div>
      </div>
    </div>
  );
}
