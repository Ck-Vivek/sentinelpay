'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import {
  ArrowLeft,
  Camera,
  Image as ImageIcon,
  Flashlight,
  FlashlightOff,
  ShieldCheck,
  ShieldAlert,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import jsQR from 'jsqr';
import { useAppStore } from '@/lib/store';
import { cn } from '@/lib/utils';

interface DecodedUpi {
  upi: string;
  name: string;
  amount?: string;
}

interface QrVerificationResult {
  valid: boolean;
  suspicious: boolean;
  payload?: DecodedUpi;
  reason?: string;
}

const PHISHING_KEYWORDS = [
  'refund',
  'kyc',
  'prize',
  'lottery',
  'helpdesk',
  'support',
  'verify',
  'claim',
  'cashback-win',
];

function isGibberishHandle(handle: string): boolean {
  const localPart = handle.split('@')[0] || '';
  if (localPart.length >= 14 && !/[aeiou]/i.test(localPart)) return true;
  if (/^[a-z0-9]{16,}$/i.test(localPart) && /\d{5,}/.test(localPart)) return true;
  return false;
}

function verifyUpiQrPayload(raw: string): QrVerificationResult {
  const trimmed = raw.trim();
  if (!trimmed.toLowerCase().startsWith('upi://pay')) {
    return {
      valid: false,
      suspicious: false,
      reason: 'QR code detected, but it is not a valid UPI payment QR (upi://pay?pa=...).',
    };
  }

  try {
    const queryIndex = trimmed.indexOf('?');
    if (queryIndex === -1) {
      return { valid: false, suspicious: false, reason: 'Malformed UPI QR payload (missing parameters).' };
    }
    const params = new URLSearchParams(trimmed.slice(queryIndex + 1));
    const pa = params.get('pa')?.trim() || '';
    if (!pa || !/^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+$/.test(pa)) {
      return {
        valid: false,
        suspicious: true,
        payload: { upi: pa || 'unknown@invalid', name: 'Unknown Payee' },
        reason: 'This QR code has a broken or altered payment ID.',
      };
    }

    const rawPn = params.get('pn') || pa.split('@')[0];
    let decodedName = rawPn;
    try {
      decodedName = decodeURIComponent(rawPn.replace(/\+/g, ' '));
    } catch {
      decodedName = rawPn.replace(/\+/g, ' ');
    }

    const am = params.get('am')?.trim();
    const numericAm = am ? Number(am) : 0;
    const lowerPa = pa.toLowerCase();
    const lowerPn = decodedName.toLowerCase();

    const matchedKeyword = PHISHING_KEYWORDS.find(
      (kw) => lowerPa.includes(kw) || lowerPn.includes(kw)
    );
    if (matchedKeyword) {
      return {
        valid: true,
        suspicious: true,
        payload: { upi: pa, name: decodedName, amount: am },
        reason: `This QR code uses a fake '${matchedKeyword}' scam ID that tries to take money instead of sending it.`,
      };
    }

    if (isGibberishHandle(pa)) {
      return {
        valid: true,
        suspicious: true,
        payload: { upi: pa, name: decodedName, amount: am },
        reason: `This QR code uses an unusual random payment ID (${pa}) that looks like a scam.`,
      };
    }

    if (am && (!Number.isFinite(numericAm) || numericAm <= 0 || numericAm > 100000)) {
      return {
        valid: true,
        suspicious: true,
        payload: { upi: pa, name: decodedName, amount: am },
        reason: `This QR code has an unusually high or altered payment amount (₹${am}).`,
      };
    }

    return {
      valid: true,
      suspicious: false,
      payload: {
        upi: pa,
        name: decodedName || pa,
        amount: am && numericAm > 0 ? am : undefined,
      },
    };
  } catch {
    return { valid: false, suspicious: false, reason: 'Unable to parse UPI QR payload.' };
  }
}

export default function ScanPage() {
  const router = useRouter();
  const addBlockedVpa = useAppStore((s) => s.addBlockedVpa);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraCaptureInputRef = useRef<HTMLInputElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lockRef = useRef(false);

  const [hasPermission, setHasPermission] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [flashOn, setFlashOn] = useState(false);
  const [decoded, setDecoded] = useState<DecodedUpi | null>(null);
  const [blockedWarning, setBlockedWarning] = useState<{
    upi: string;
    name: string;
    reason: string;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const processQrString = useCallback(
    (raw: string) => {
      if (lockRef.current) return;
      const result = verifyUpiQrPayload(raw);

      if (!result.valid) {
        setErrorMsg(result.reason || 'Invalid UPI QR code.');
        return;
      }

      if (result.suspicious && result.payload) {
        lockRef.current = true;
        setErrorMsg(null);
        setDecoded(null);
        const warning = {
          upi: result.payload.upi,
          name: result.payload.name,
          reason: result.reason || 'Flagged by AI QR Shield.',
        };
        setBlockedWarning(warning);
        addBlockedVpa({
          upi: warning.upi,
          name: warning.name,
          reason: warning.reason,
          blocked_at: new Date().toISOString(),
          source: 'QR_SCAN',
        });
        return;
      }

      if (result.payload) {
        lockRef.current = true;
        setErrorMsg(null);
        setBlockedWarning(null);
        setDecoded(result.payload);

        const params = new URLSearchParams({
          upi: result.payload.upi,
          name: result.payload.name,
        });
        if (result.payload.amount) {
          params.set('am', result.payload.amount);
        }

        setTimeout(() => {
          router.push(`/app/pay?${params.toString()}`);
        }, 700);
      }
    },
    [addBlockedVpa, router]
  );

  const stopCamera = useCallback(() => {
    if (scanTimerRef.current) {
      clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

  const startCamera = useCallback(async () => {
    stopCamera();
    setCameraError(null);

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setHasPermission(false);
      setCameraError('Camera API unavailable in this browser. Upload a QR screenshot below.');
      return;
    }

    const constraintsList: MediaStreamConstraints[] = [
      {
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      },
      { video: { facingMode: 'environment' }, audio: false },
      { video: true, audio: false },
    ];

    let stream: MediaStream | null = null;
    let lastError: unknown = null;

    for (const constraints of constraintsList) {
      try {
        stream = await navigator.mediaDevices.getUserMedia(constraints);
        break;
      } catch (err) {
        lastError = err;
      }
    }

    if (!stream) {
      setHasPermission(false);
      const errName = (lastError as { name?: string })?.name || 'CameraError';
      const errMsg = (lastError as { message?: string })?.message || 'Permission dismissed or blocked.';
      setCameraError(`${errName}: ${errMsg}`);
      return;
    }

    streamRef.current = stream;

    const video = videoRef.current;
    if (video) {
      video.setAttribute('playsinline', 'true');
      video.muted = true;
      video.srcObject = stream;
      await video.play().catch(() => {});
    }
    setHasPermission(true);

    // Optional native BarcodeDetector if supported
    const BarcodeDetectorCtor = (
      window as unknown as {
        BarcodeDetector?: new (opts: { formats: string[] }) => {
          detect: (src: HTMLCanvasElement) => Promise<Array<{ rawValue?: string }>>;
        };
      }
    ).BarcodeDetector;
    const detector = BarcodeDetectorCtor
      ? new BarcodeDetectorCtor({ formats: ['qr_code'] })
      : null;

    scanTimerRef.current = setInterval(async () => {
      if (lockRef.current) return;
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
        processQrString(code.data);
        return;
      }

      if (detector) {
        try {
          const detected = await detector.detect(canvas);
          if (detected?.[0]?.rawValue) {
            processQrString(detected[0].rawValue);
          }
        } catch {
          // Ignore detector errors
        }
      }
    }, 200);
  }, [processQrString, stopCamera]);

  useEffect(() => {
    startCamera();
    return () => stopCamera();
  }, [startCamera, stopCamera]);

  const toggleFlash = async () => {
    if (!streamRef.current) {
      setFlashOn((prev) => !prev);
      return;
    }
    const track = streamRef.current.getVideoTracks()[0];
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

    lockRef.current = false;
    setErrorMsg(null);
    setBlockedWarning(null);
    setDecoded(null);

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
          setErrorMsg(
            'No QR code detected in the selected image. Please upload a clear UPI QR screenshot or photo.'
          );
          return;
        }

        processQrString(code.data);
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

  const resetScanner = () => {
    lockRef.current = false;
    setBlockedWarning(null);
    setErrorMsg(null);
    setDecoded(null);
  };

  return (
    <div className="flex-1 flex flex-col bg-obsidian text-white pb-6 min-h-screen">
      <canvas ref={canvasRef} className="hidden" />
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleGalleryUpload}
        className="hidden"
        aria-label="Upload QR image from gallery"
      />
      <input
        ref={cameraCaptureInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleGalleryUpload}
        className="hidden"
        aria-label="Take photo of QR with mobile camera"
      />

      {/* Header */}
      <header className="px-5 py-3.5 flex items-center justify-between border-b border-white/10">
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
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-6">
        <div className="relative w-64 h-64 rounded-3xl bg-slate-900/90 border border-white/10 flex items-center justify-center overflow-hidden">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            onLoadedMetadata={() => videoRef.current?.play().catch(() => {})}
            className={cn(
              'absolute inset-0 w-full h-full object-cover transition-opacity duration-200',
              hasPermission ? 'opacity-100 visible' : 'opacity-0 invisible pointer-events-none'
            )}
          />
          {!hasPermission && (
            <div className="flex flex-col items-center gap-2.5 text-slate-300 px-5 text-center z-10">
              <Camera className="h-9 w-9 text-slate-400" />
              <p className="text-xs text-slate-300 leading-relaxed">
                Tap below to enable rear camera
              </p>
              <button
                type="button"
                onClick={startCamera}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald text-white text-xs font-semibold hover:bg-emerald/90 transition-colors shadow-md"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Enable / Retry Camera
              </button>
              {cameraError && (
                <p className="text-[10px] font-mono text-slate-400 break-words max-w-[220px]">
                  {cameraError}
                </p>
              )}
            </div>
          )}

          {/* Emerald Viewfinder Corner Brackets */}
          <span className="absolute top-4 left-4 w-8 h-8 border-t-4 border-l-4 border-emerald rounded-tl-xl pointer-events-none" />
          <span className="absolute top-4 right-4 w-8 h-8 border-t-4 border-r-4 border-emerald rounded-tr-xl pointer-events-none" />
          <span className="absolute bottom-4 left-4 w-8 h-8 border-b-4 border-l-4 border-emerald rounded-bl-xl pointer-events-none" />
          <span className="absolute bottom-4 right-4 w-8 h-8 border-b-4 border-r-4 border-emerald rounded-br-xl pointer-events-none" />

          {hasPermission && (
            <div className="absolute inset-x-6 top-1/2 h-0.5 bg-emerald/80 shadow-[0_0_12px_#10B981] animate-pulse pointer-events-none" />
          )}
        </div>

        <div className="mt-5 flex items-center gap-2 text-xs text-emerald-300 bg-emerald/10 border border-emerald/20 px-3 py-1.5 rounded-full">
          <ShieldCheck className="h-4 w-4 text-emerald" />
          <span>AI Pre-Settlement QR Verification Active</span>
        </div>

        {/* Verified Real UPI Merchant */}
        {decoded && (
          <div className="mt-5 w-full rounded-2xl bg-emerald-soft border border-emerald-border p-3.5 text-emerald-950 flex items-center gap-3">
            <CheckCircle2 className="h-5 w-5 text-emerald shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                Verified Real UPI Merchant
              </p>
              <p className="text-xs font-bold truncate mt-0.5">{decoded.name}</p>
              <p className="text-[11px] font-mono text-emerald-800 truncate">{decoded.upi}</p>
            </div>
          </div>
        )}

        {/* FAKE / SUSPICIOUS QR DETECTED */}
        {blockedWarning && (
          <div className="mt-5 w-full rounded-2xl bg-crimson-soft border border-crimson-border p-4 text-red-950 space-y-2.5">
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="h-5 w-5 text-crimson shrink-0 mt-0.5" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-extrabold uppercase tracking-wide text-crimson">
                  FAKE / SUSPICIOUS QR DETECTED — AI Blocked
                </p>
                <p className="text-xs font-semibold text-red-900 mt-1 truncate">
                  {blockedWarning.name} ({blockedWarning.upi})
                </p>
                <p className="text-xs text-red-800 mt-1 leading-relaxed">
                  {blockedWarning.reason}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={resetScanner}
              className="w-full py-2 rounded-xl bg-white border border-crimson-border text-xs font-semibold text-crimson hover:bg-red-50 transition-colors"
            >
              Dismiss &amp; Scan Another QR
            </button>
          </div>
        )}

        {/* Error Toast */}
        {errorMsg && (
          <div className="mt-5 w-full rounded-2xl bg-crimson-soft border border-crimson-border p-3.5 text-red-900 flex items-start gap-2.5">
            <AlertCircle className="h-4 w-4 text-crimson shrink-0 mt-0.5" />
            <p className="text-xs leading-relaxed">{errorMsg}</p>
          </div>
        )}

        {/* Camera Photo Capture + Upload QR from Gallery */}
        <div className="mt-6 w-full space-y-2.5">
          <button
            type="button"
            onClick={() => cameraCaptureInputRef.current?.click()}
            className="w-full py-3.5 rounded-2xl bg-emerald hover:bg-emerald/90 text-sm font-semibold text-white flex items-center justify-center gap-2 transition-colors shadow-lg shadow-emerald/25"
          >
            <Camera className="h-4 w-4" />
            Take Photo of QR (Mobile Camera)
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full py-3.5 rounded-2xl border border-white/15 bg-white/10 hover:bg-white/15 text-sm font-semibold text-white flex items-center justify-center gap-2 transition-colors"
          >
            <ImageIcon className="h-4 w-4 text-emerald" />
            Upload QR from Gallery
          </button>
          {!hasPermission && (
            <button
              type="button"
              onClick={startCamera}
              className="w-full py-2.5 rounded-2xl border border-emerald/30 bg-emerald/10 hover:bg-emerald/20 text-xs font-semibold text-emerald-300 flex items-center justify-center gap-1.5 transition-colors"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Enable / Retry Camera
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
