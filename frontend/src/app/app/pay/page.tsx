'use client';

import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  CheckCircle2,
  Lock,
  MapPin,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  WifiOff,
  AlertTriangle,
  X,
  MessageSquare,
  Wallet,
} from 'lucide-react';
import { ToggleSwitch } from '@/components/ui/ToggleSwitch';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { useAppStore } from '@/lib/store';
import { api } from '@/lib/api';
import { getDeviceFingerprint } from '@/lib/fingerprint';
import { cn, formatCurrency, getInitials } from '@/lib/utils';
import type { Transaction } from '@/lib/types';

type OverlayMode = 'none' | 'otp' | 'upi_pin' | 'timeout' | 'pin' | 'blocked' | 'success';

function PayContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const {
    wallet,
    devices,
    setWallet,
    debitWallet,
    addTransaction,
    updateTransaction,
    incrementDoubleChargesPrevented,
    simulateWeakNetwork,
    setSimulateWeakNetwork,
    highAmountDemo,
    setHighAmountDemo,
    spoofLocationDelhi,
    setSpoofLocationDelhi,
    newUnrecognizedDevice,
    setNewUnrecognizedDevice,
  } = useAppStore();

  const merchantName =
    searchParams.get('name') || searchParams.get('merchant') || 'Nandini Tea Stall';
  const merchantUpi = searchParams.get('upi') || 'nandini@okicici';
  const category = searchParams.get('category') || 'UPI Transfer';

  const [amountStr, setAmountStr] = useState(searchParams.get('am') || '15');
  const [note, setNote] = useState('');
  const [labDrawerOpen, setLabDrawerOpen] = useState(false);
  const tapCountRef = useRef(0);
  const tapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [clientFp, setClientFp] = useState('#FP-0000');
  const [overlay, setOverlay] = useState<OverlayMode>('none');
  const [isLocked, setIsLocked] = useState(false);
  const [pollProgress, setPollProgress] = useState(15);
  const [upiPinDigits, setUpiPinDigits] = useState(['', '', '', '', '', '']);
  const [upiPinError, setUpiPinError] = useState('');
  const [submittingPayment, setSubmittingPayment] = useState(false);

  const [generatedOtp, setGeneratedOtp] = useState('');
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
  const [otpError, setOtpError] = useState('');
  const [otpCountdown, setOtpCountdown] = useState(10);
  const [showSmsBanner, setShowSmsBanner] = useState(false);
  const otpIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const smsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [pinDigits, setPinDigits] = useState(['', '', '', '']);
  const [pinError, setPinError] = useState('');
  const [verifyingPin, setVerifyingPin] = useState(false);
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);
  const [blockReasons, setBlockReasons] = useState<string[]>([
    'Unrecognized device login',
    'Impossible travel (Bengaluru → Delhi)',
    'AI Risk Score: 0.94',
  ]);
  const [riskScoreDisplay, setRiskScoreDisplay] = useState(0.08);
  const [latencyDisplay, setLatencyDisplay] = useState(34);

  const numericAmount = useMemo(() => {
    const cleaned = Number(amountStr.replace(/[^0-9.]/g, ''));
    return Number.isFinite(cleaned) && cleaned > 0 ? cleaned : 0;
  }, [amountStr]);

  const formattedAmount = useMemo(() => {
    if (!numericAmount) return '0';
    return numericAmount.toLocaleString('en-IN');
  }, [numericAmount]);

  useEffect(() => {
    setClientFp(getDeviceFingerprint());
  }, []);

  const isCurrentDeviceRevoked = useMemo(() => {
    return devices.some((d) => d.device_fp === clientFp && d.is_revoked);
  }, [devices, clientFp]);

  const handleLocationPillTap = () => {
    tapCountRef.current += 1;
    if (tapTimerRef.current) clearTimeout(tapTimerRef.current);
    if (tapCountRef.current >= 3) {
      tapCountRef.current = 0;
      setLabDrawerOpen((prev) => !prev);
      return;
    }
    tapTimerRef.current = setTimeout(() => {
      tapCountRef.current = 0;
    }, 1000);
  };

  // Dynamic Live Telemetry banner
  const telemetry = useMemo(() => {
    if (isCurrentDeviceRevoked) {
      return {
        tone: 'crimson',
        text: `Session Revoked (${clientFp}) • Payments Blocked`,
        dot: 'bg-crimson',
        bg: 'bg-crimson-soft border-crimson-border text-red-800',
      };
    }
    if (spoofLocationDelhi && newUnrecognizedDevice) {
      return {
        tone: 'crimson',
        text: 'High Risk Telemetry • Delhi • Unrecognized Device',
        dot: 'bg-crimson',
        bg: 'bg-crimson-soft border-crimson-border text-red-800',
      };
    }
    if (spoofLocationDelhi) {
      return {
        tone: 'amber',
        text: 'Location Shift: Delhi • Step-Up Armed',
        dot: 'bg-amber',
        bg: 'bg-amber-soft border-amber-border text-amber-900',
      };
    }
    if (newUnrecognizedDevice) {
      return {
        tone: 'amber',
        text: 'New Unrecognized Device • Step-Up Armed',
        dot: 'bg-amber',
        bg: 'bg-amber-soft border-amber-border text-amber-900',
      };
    }
    if (simulateWeakNetwork) {
      return {
        tone: 'amber',
        text: 'Weak Network Mode • Idempotency Lock Armed',
        dot: 'bg-amber',
        bg: 'bg-amber-soft border-amber-border text-amber-900',
      };
    }
    return {
      tone: 'emerald',
      text: `Device ${clientFp} • Bengaluru • IP Safe`,
      dot: 'bg-emerald',
      bg: 'bg-emerald-soft border-emerald-border text-emerald-800',
    };
  }, [isCurrentDeviceRevoked, clientFp, spoofLocationDelhi, newUnrecognizedDevice, simulateWeakNetwork]);

  // Reset lock if user edits amount while idle
  useEffect(() => {
    if (overlay === 'none') {
      setIsLocked(false);
    }
  }, [overlay]);

  const makeLocalTx = (
    orderId: string,
    status: string,
    decision: string,
    riskScore: number,
    reasons: string[],
    latencyMs: number
  ): Transaction => ({
    order_id: orderId,
    payment_id: `pay-${orderId}`,
    recipient_upi: merchantUpi,
    recipient_name: merchantName,
    category,
    amount: numericAmount,
    status,
    idempotency_key: `idem-${orderId}`,
    decision,
    risk_score: riskScore,
    risk_reasons: reasons,
    device_fp: newUnrecognizedDevice ? 'FP-NEW-99X' : clientFp,
    ip_address: spoofLocationDelhi ? '182.73.19.44' : '103.21.124.18',
    city: spoofLocationDelhi ? 'Delhi' : 'Bengaluru',
    latency_ms: latencyMs,
    created_at: new Date().toISOString(),
    review: null,
  });

  const clearOtpTimers = () => {
    if (otpIntervalRef.current) {
      clearInterval(otpIntervalRef.current);
      otpIntervalRef.current = null;
    }
    if (smsTimerRef.current) {
      clearTimeout(smsTimerRef.current);
      smsTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearOtpTimers();
  }, []);

  useEffect(() => {
    if (overlay === 'otp') {
      const timer = setTimeout(() => {
        document.getElementById('otp-box-0')?.focus();
      }, 50);
      return () => clearTimeout(timer);
    }
    if (overlay === 'upi_pin') {
      const timer = setTimeout(() => {
        document.getElementById('upi-pin-box-0')?.focus();
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [overlay]);

  const focusActiveOtpBox = () => {
    const firstEmpty = otpDigits.findIndex((d) => !d);
    const targetIdx = firstEmpty === -1 ? 5 : firstEmpty;
    document.getElementById(`otp-box-${targetIdx}`)?.focus();
  };

  const focusActiveUpiPinBox = () => {
    const firstEmpty = upiPinDigits.findIndex((d) => !d);
    const targetIdx = firstEmpty === -1 ? 5 : firstEmpty;
    document.getElementById(`upi-pin-box-${targetIdx}`)?.focus();
  };

  const startOtpFlow = () => {
    clearOtpTimers();
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    setGeneratedOtp(code);
    setOtpDigits(['', '', '', '', '', '']);
    setOtpError('');
    setOtpCountdown(10);
    setShowSmsBanner(false);
    setOverlay('otp');

    otpIntervalRef.current = setInterval(() => {
      setOtpCountdown((prev) => {
        if (prev <= 1) {
          if (otpIntervalRef.current) {
            clearInterval(otpIntervalRef.current);
            otpIntervalRef.current = null;
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    smsTimerRef.current = setTimeout(() => {
      setShowSmsBanner(true);
    }, 4000);
  };

  const handleOtpChange = (index: number, val: string) => {
    const cleaned = val.replace(/\D/g, '');
    if (cleaned.length > 1) {
      const sliced = cleaned.slice(0, 6).split('');
      const next = ['', '', '', '', '', ''];
      sliced.forEach((d, i) => {
        next[i] = d;
      });
      setOtpDigits(next);
      setOtpError('');
      const focusIdx = Math.min(5, sliced.length - 1);
      document.getElementById(`otp-box-${focusIdx}`)?.focus();
      return;
    }
    const digit = cleaned.slice(-1);
    const next = [...otpDigits];
    next[index] = digit;
    setOtpDigits(next);
    setOtpError('');
    if (digit && index < 5) {
      document.getElementById(`otp-box-${index + 1}`)?.focus();
    }
  };

  const handleVerifyOtp = () => {
    const entered = otpDigits.join('');
    if (entered.length !== 6 || entered !== generatedOtp) {
      setOtpError('Invalid OTP. Check the SMS notification.');
      return;
    }
    clearOtpTimers();
    setShowSmsBanner(false);
    setOtpError('');
    setUpiPinDigits(['', '', '', '', '', '']);
    setUpiPinError('');
    setOverlay('upi_pin');
  };

  const handleUpiPinChange = (index: number, val: string) => {
    const cleaned = val.replace(/\D/g, '');
    if (cleaned.length > 1) {
      const sliced = cleaned.slice(0, 6).split('');
      const next = ['', '', '', '', '', ''];
      sliced.forEach((d, i) => {
        next[i] = d;
      });
      setUpiPinDigits(next);
      setUpiPinError('');
      const focusIdx = Math.min(5, sliced.length - 1);
      document.getElementById(`upi-pin-box-${focusIdx}`)?.focus();
      return;
    }
    const digit = cleaned.slice(-1);
    const next = [...upiPinDigits];
    next[index] = digit;
    setUpiPinDigits(next);
    setUpiPinError('');
    if (digit && index < 5) {
      document.getElementById(`upi-pin-box-${index + 1}`)?.focus();
    }
  };

  const handleVerifyUpiPin = async () => {
    const pin = upiPinDigits.join('');
    if (pin !== '123456') {
      setUpiPinError('Incorrect UPI PIN. Please try again.');
      setUpiPinDigits(['', '', '', '', '', '']);
      setTimeout(() => document.getElementById('upi-pin-box-0')?.focus(), 20);
      return;
    }
    setUpiPinError('');
    await executePaymentSubmission();
  };

  const handlePay = () => {
    if (numericAmount <= 0 || isLocked) return;

    if (numericAmount > wallet.user.wallet_balance) {
      setBlockReasons([
        `Insufficient wallet balance (Available: ${formatCurrency(wallet.user.wallet_balance)})`,
      ]);
      setOverlay('blocked');
      return;
    }

    if (numericAmount > 5000) {
      startOtpFlow();
      return;
    }

    setUpiPinDigits(['', '', '', '', '', '']);
    setUpiPinError('');
    setOverlay('upi_pin');
  };

  const executePaymentSubmission = async () => {
    if (numericAmount <= 0 || isLocked || submittingPayment) return;
    setSubmittingPayment(true);

    const idempotencyKey = `idem-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const localOrderId = `ord-${Date.now()}`;

    // Determine expected outcome locally for instant fallback
    const bothRiskOn = spoofLocationDelhi && newUnrecognizedDevice;
    const oneRiskOn = (spoofLocationDelhi || newUnrecognizedDevice) && !bothRiskOn;
    const needsStepUp = !bothRiskOn && (numericAmount > 5000 || oneRiskOn);

    // 1. Weak Network Overlay A ("Poll, Don't Re-Pay")
    if (simulateWeakNetwork && !bothRiskOn && !needsStepUp) {
      setIsLocked(true);
      setOverlay('timeout');
      setPollProgress(18);
      setActiveOrderId(localOrderId);

      // Try backend initiation in parallel
      let backendOrderId = localOrderId;
      try {
        const resp = await api.initiatePayment({
          recipient_upi: merchantUpi,
          recipient_name: merchantName,
          category,
          amount: numericAmount,
          idempotency_key: idempotencyKey,
          device_fp: clientFp,
          city: 'Bengaluru',
          ip_address: '103.21.124.18',
          simulate_weak_network: true,
          spoof_location_delhi: false,
          new_unrecognized_device: false,
        });
        backendOrderId = resp.order_id;
        setActiveOrderId(backendOrderId);
        setLatencyDisplay(resp.latency_ms || 36);
      } catch {
        // Offline fallback continues smoothly
      }

      const start = Date.now();
      const timer = setInterval(() => {
        const elapsed = Date.now() - start;
        const pct = Math.min(95, Math.round((elapsed / 2500) * 100));
        setPollProgress(pct);
      }, 150);

      setTimeout(async () => {
        clearInterval(timer);
        setPollProgress(100);
        try {
          await api.getPaymentStatus(backendOrderId);
        } catch {
          // Local settlement
        }
        debitWallet(numericAmount);
        incrementDoubleChargesPrevented(1);
        addTransaction(
          makeLocalTx(
            backendOrderId,
            'PAID',
            'APPROVE',
            0.11,
            ['Idempotency lock prevented duplicate charge during weak network'],
            36
          )
        );
        setRiskScoreDisplay(0.11);
        setIsLocked(false);
        setSubmittingPayment(false);
        setOverlay('success');
      }, 2500);
      return;
    }

    // Call backend if available, else deterministic local engine
    try {
      const resp = await api.initiatePayment({
        recipient_upi: merchantUpi,
        recipient_name: merchantName,
        category,
        amount: numericAmount,
        idempotency_key: idempotencyKey,
        device_fp: clientFp,
        city: 'Bengaluru',
        ip_address: '103.21.124.18',
        simulate_weak_network: simulateWeakNetwork,
        spoof_location_delhi: spoofLocationDelhi,
        new_unrecognized_device: newUnrecognizedDevice,
      });

      setActiveOrderId(resp.order_id);
      setRiskScoreDisplay(resp.risk_score);
      setLatencyDisplay(resp.latency_ms || 38);

      if (resp.decision === 'DECLINE' || resp.status === 'FAILED') {
        const reasons = resp.risk_reasons?.length
          ? resp.risk_reasons
          : [
              'Unrecognized device login',
              'Impossible travel (Bengaluru → Delhi)',
              `AI Risk Score: ${resp.risk_score.toFixed(2)}`,
            ];
        setBlockReasons(reasons);
        addTransaction(
          makeLocalTx(
            resp.order_id,
            'FAILED',
            'DECLINE',
            resp.risk_score,
            reasons,
            resp.latency_ms || 39
          )
        );
        setOverlay('blocked');
        return;
      }

      if (resp.decision === 'CHALLENGE' || resp.status === 'HELD_FOR_REVIEW') {
        if (numericAmount > 5000 && !spoofLocationDelhi && !newUnrecognizedDevice) {
          // User already completed high-amount SMS OTP + 6-digit UPI PIN (123456)
          try {
            await api.verifyPin(resp.order_id, { pin: '1234' });
          } catch {
            // Local completion fallback
          }
          debitWallet(numericAmount);
          addTransaction(
            makeLocalTx(
              resp.order_id,
              'PAID',
              'APPROVE',
              resp.risk_score,
              ['SMS OTP + 6-Digit UPI PIN verified', ...(resp.risk_reasons || [])],
              resp.latency_ms || 41
            )
          );
          api.getWallet().then((w) => { if (w?.user) setWallet(w); }).catch(() => {});
          setOverlay('success');
          return;
        }

        addTransaction(
          makeLocalTx(
            resp.order_id,
            'HELD_FOR_REVIEW',
            'CHALLENGE',
            resp.risk_score,
            resp.risk_reasons || ['Step-Up PIN verification required'],
            resp.latency_ms || 41
          )
        );
        setPinDigits(['', '', '', '']);
        setPinError('');
        setOverlay('pin');
        return;
      }

      // Normal approval
      debitWallet(numericAmount);
      addTransaction(
        makeLocalTx(
          resp.order_id,
          'PAID',
          'APPROVE',
          resp.risk_score,
          resp.risk_reasons || ['Trusted device verified', 'Normal spend pattern'],
          resp.latency_ms || 34
        )
      );
      api.getWallet().then((w) => { if (w?.user) setWallet(w); }).catch(() => {});
      setOverlay('success');
      return;
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number; data?: { detail?: string } } })?.response?.status;
      const detail = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      if (status === 400 && detail) {
        setBlockReasons([detail]);
        setOverlay('blocked');
        return;
      }
      // Offline / Backend-free deterministic simulation
      setActiveOrderId(localOrderId);

      if (bothRiskOn) {
        const reasons = [
          'Unrecognized device login',
          'Impossible travel (Bengaluru → Delhi)',
          'AI Risk Score: 0.94',
        ];
        setBlockReasons(reasons);
        setRiskScoreDisplay(0.94);
        setLatencyDisplay(39);
        addTransaction(makeLocalTx(localOrderId, 'FAILED', 'DECLINE', 0.94, reasons, 39));
        setOverlay('blocked');
        return;
      }

      if (needsStepUp) {
        const score = oneRiskOn ? 0.62 : 0.54;
        setRiskScoreDisplay(score);
        setLatencyDisplay(41);
        addTransaction(
          makeLocalTx(
            localOrderId,
            'HELD_FOR_REVIEW',
            'CHALLENGE',
            score,
            ['Step-Up PIN verification required'],
            41
          )
        );
        setPinDigits(['', '', '', '']);
        setPinError('');
        setOverlay('pin');
        return;
      }

      // Normal Approve
      setRiskScoreDisplay(0.08);
      setLatencyDisplay(34);
      debitWallet(numericAmount);
      addTransaction(
        makeLocalTx(
          localOrderId,
          'PAID',
          'APPROVE',
          0.08,
          ['Trusted device verified', 'Normal spend pattern in Bengaluru'],
          34
        )
      );
      setOverlay('success');
    } finally {
      setSubmittingPayment(false);
    }
  };

  const handlePinChange = (index: number, val: string) => {
    const digit = val.replace(/\D/g, '').slice(-1);
    const next = [...pinDigits];
    next[index] = digit;
    setPinDigits(next);
    setPinError('');
    if (digit && index < 3) {
      const nextEl = document.getElementById(`pin-box-${index + 1}`);
      nextEl?.focus();
    }
  };

  const handleVerifyPin = async () => {
    const pin = pinDigits.join('');
    if (pin.length !== 4) {
      setPinError('Enter all 4 digits (demo PIN: 1234 or 4819)');
      return;
    }
    if (pin !== '1234' && pin !== '4819') {
      setPinError('Incorrect PIN. Use 1234 or 4819 for demo.');
      return;
    }

    setVerifyingPin(true);
    try {
      if (activeOrderId) {
        try {
          await api.verifyPin(activeOrderId, { pin });
        } catch {
          // Local completion when backend is offline
        }
        updateTransaction(activeOrderId, { status: 'PAID', decision: 'APPROVE' });
      }
      debitWallet(numericAmount);
      setOverlay('success');
    } finally {
      setVerifyingPin(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col bg-alabaster pb-8 overflow-y-auto relative min-h-screen">
      {/* Header */}
      <header className="px-5 py-4 border-b border-slate-200 bg-white sticky top-0 z-20 flex items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => router.back()}
            className="p-2 -ml-2 rounded-full hover:bg-slate-100 text-slate-700 transition-colors"
            aria-label="Back"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <h1 className="text-base font-bold text-obsidian">Instant UPI Transfer</h1>
        </div>
        <button
          type="button"
          onClick={handleLocationPillTap}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200/70 text-[11px] font-medium text-slate-600 transition-colors select-none"
          title="Current location"
        >
          <MapPin className="h-3 w-3 text-emerald" />
          <span>Bengaluru, IN</span>
        </button>
      </header>

          <div className="px-5 py-5 space-y-5">
            {/* Recipient Card */}
            <div className="bg-white border border-slate-200 rounded-3xl p-4 shadow-card flex items-center gap-3.5">
              <div className="h-12 w-12 rounded-2xl bg-amber-soft border border-amber-border flex items-center justify-center text-sm font-bold text-amber-800 flex-shrink-0">
                {getInitials(merchantName)}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-obsidian truncate">{merchantName}</p>
                <p className="text-xs text-slate-500 font-mono truncate">{merchantUpi}</p>
              </div>
              <div className="h-7 w-7 rounded-full bg-emerald-soft flex items-center justify-center flex-shrink-0">
                <CheckCircle2 className="h-4 w-4 text-emerald" />
              </div>
            </div>

            {/* Amount & Note Card */}
            <div className="bg-white border border-slate-200 rounded-3xl p-5 shadow-card space-y-4">
              <div className="text-center">
                <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                  Enter Amount
                </p>
                <div className="mt-2 flex items-center justify-center gap-1">
                  <span className="text-3xl font-bold text-obsidian">₹</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={amountStr}
                    onChange={(e) => setAmountStr(e.target.value.replace(/[^0-9]/g, ''))}
                    className="w-40 text-center text-4xl font-extrabold text-obsidian tabular-nums bg-transparent border-b-2 border-slate-200 focus:border-obsidian focus:outline-none py-1"
                    aria-label="Transfer amount in INR"
                  />
                </div>
                <p className="mt-1.5 text-[11px] text-slate-400">
                  Available Balance: {formatCurrency(wallet.user.wallet_balance)}
                </p>
              </div>

              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Payment note (optional)"
                className="w-full px-4 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-obsidian/20"
              />
            </div>

            {/* Live Telemetry Strip */}
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-slate-500 px-1">Live Telemetry</p>
              <div
                className={cn(
                  'px-4 py-2.5 rounded-2xl border text-xs font-medium flex items-center gap-2 transition-colors',
                  telemetry.bg
                )}
              >
                <span className={cn('h-2 w-2 rounded-full flex-shrink-0', telemetry.dot)} />
                <span>{telemetry.text}</span>
              </div>
            </div>

            {/* Discreet Lab Test Controls Drawer (revealed via triple-tap on Bengaluru, IN pill) */}
            {labDrawerOpen && (
              <div className="bg-white border border-slate-200 rounded-3xl shadow-card overflow-hidden animate-in fade-in duration-150">
                <div className="px-5 py-3 flex items-center justify-between border-b border-slate-100 bg-slate-50/70">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Lab Test Controls
                  </span>
                  <button
                    type="button"
                    onClick={() => setLabDrawerOpen(false)}
                    className="p-1 rounded-full hover:bg-slate-200/60 text-slate-500"
                    aria-label="Close Lab Test Controls"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="px-5 pb-4 pt-2 space-y-3.5">
                  <div className="flex items-center justify-between pt-1">
                    <div className="flex items-center gap-2.5">
                      <Wallet className="h-4 w-4 text-emerald" />
                      <span className="text-xs font-medium text-slate-700">
                        High-Amount Demo (₹45,000)
                      </span>
                    </div>
                    <ToggleSwitch
                      checked={highAmountDemo}
                      onChange={(e) => setHighAmountDemo(e.target.checked)}
                      aria-label="High-Amount Demo (₹45,000)"
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <WifiOff className="h-4 w-4 text-slate-500" />
                      <span className="text-xs font-medium text-slate-700">
                        Simulate Weak Network
                      </span>
                    </div>
                    <ToggleSwitch
                      label=""
                      checked={simulateWeakNetwork}
                      onChange={(e) => setSimulateWeakNetwork(e.target.checked)}
                      aria-label="Simulate Weak Network"
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <MapPin className="h-4 w-4 text-slate-500" />
                      <span className="text-xs font-medium text-slate-700">
                        Spoof Location: Delhi
                      </span>
                    </div>
                    <ToggleSwitch
                      label=""
                      checked={spoofLocationDelhi}
                      onChange={(e) => setSpoofLocationDelhi(e.target.checked)}
                      aria-label="Spoof Location Delhi"
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <Smartphone className="h-4 w-4 text-slate-500" />
                      <span className="text-xs font-medium text-slate-700">
                        New Unrecognized Device
                      </span>
                    </div>
                    <ToggleSwitch
                      label=""
                      checked={newUnrecognizedDevice}
                      onChange={(e) => setNewUnrecognizedDevice(e.target.checked)}
                      aria-label="New Unrecognized Device"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Dynamic Primary Pay CTA */}
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={handlePay}
                disabled={isLocked || numericAmount <= 0}
                className={cn(
                  'w-full py-4 rounded-2xl font-semibold text-sm flex items-center justify-center gap-2 transition-all shadow-md',
                  isLocked
                    ? 'bg-slate-200 text-slate-500 cursor-not-allowed shadow-none'
                    : 'bg-obsidian hover:bg-obsidian-light text-white active:scale-[0.99]'
                )}
              >
                {isLocked ? (
                  <>
                    <Lock className="h-4 w-4" />
                    Pay ₹{formattedAmount} (Locked)
                  </>
                ) : (
                  <>Pay ₹{formattedAmount} Securely</>
                )}
              </button>

              <p className="text-center text-[11px] text-slate-500 flex items-center justify-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald" />
                Protected by SentinelPay Real-Time AI Shield
              </p>
            </div>
          </div>

          {/* REALISTIC SMS NOTIFICATION BANNER (slides down at 4s for >₹5,000 OTP) */}
          {showSmsBanner && (
            <div className="fixed top-3 left-1/2 -translate-x-1/2 w-[calc(100%-24px)] max-w-[396px] z-[60] animate-in slide-in-from-top duration-300">
              <div className="bg-slate-900/95 backdrop-blur text-white rounded-2xl shadow-2xl border border-white/15 p-3.5 flex items-start gap-3">
                <div className="h-9 w-9 rounded-xl bg-emerald flex items-center justify-center shrink-0 mt-0.5">
                  <MessageSquare className="h-5 w-5 text-white" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-200">Messages • Now</span>
                    <button
                      type="button"
                      onClick={() => setShowSmsBanner(false)}
                      className="text-slate-400 hover:text-white"
                      aria-label="Dismiss SMS"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="text-xs text-slate-100 mt-1 leading-relaxed">
                    SentinelPay Alert: Your OTP for ₹{formattedAmount} transfer is{' '}
                    <strong className="font-mono text-emerald-300 tracking-wider">{generatedOtp}</strong>.
                    Do not share with anyone.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* OVERLAY: HIGH-AMOUNT OTP VERIFICATION (> ₹5,000) */}
          {overlay === 'otp' && (
            <div className="fixed inset-0 z-50 min-h-[100dvh] bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 pb-[env(safe-area-inset-bottom)]">
              <div className="w-full max-w-[388px] max-h-[85dvh] overflow-y-auto bg-white rounded-3xl p-6 space-y-4 shadow-2xl">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-base font-bold text-obsidian">OTP Verification</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      High-value transfer security check (&gt; ₹5,000)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      clearOtpTimers();
                      setShowSmsBanner(false);
                      setOverlay('none');
                    }}
                    className="text-xs font-medium text-slate-500 hover:text-slate-800"
                  >
                    Cancel
                  </button>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-4">
                  <p className="text-xs text-slate-700">
                    Enter the 6-digit OTP sent to your registered mobile for{' '}
                    <strong className="text-obsidian">₹{formattedAmount}</strong>.
                  </p>

                  <div
                    className="flex justify-between gap-2 cursor-text"
                    onClick={focusActiveOtpBox}
                  >
                    {otpDigits.map((digit, idx) => (
                      <input
                        key={idx}
                        id={`otp-box-${idx}`}
                        type="tel"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        autoComplete={idx === 0 ? 'one-time-code' : 'off'}
                        maxLength={6}
                        value={digit}
                        onChange={(e) => handleOtpChange(idx, e.target.value)}
                        onPaste={(e) => {
                          const pasted = e.clipboardData.getData('text');
                          if (pasted) {
                            e.preventDefault();
                            handleOtpChange(idx, pasted);
                          }
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Backspace' && !digit && idx > 0) {
                            document.getElementById(`otp-box-${idx - 1}`)?.focus();
                          }
                        }}
                        className="w-11 h-12 text-center text-lg font-bold font-mono bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald"
                        aria-label={`OTP digit ${idx + 1}`}
                      />
                    ))}
                  </div>

                  {otpError && (
                    <p className="text-xs text-crimson font-medium text-center">{otpError}</p>
                  )}

                  <div className="flex items-center justify-between text-xs">
                    {otpCountdown > 0 ? (
                      <span className="text-slate-500 font-medium tabular-nums">
                        Resend OTP in {otpCountdown}s...
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={startOtpFlow}
                        className="text-emerald font-semibold hover:underline"
                      >
                        Resend OTP
                      </button>
                    )}
                    <span className="text-slate-400">SMS Auto-Delivery</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleVerifyOtp}
                  className="w-full py-3.5 rounded-2xl bg-obsidian hover:bg-obsidian-light text-white font-semibold text-sm transition-colors"
                >
                  Verify OTP
                </button>
              </div>
            </div>
          )}

          {/* OVERLAY: ENTER 6-DIGIT UPI PIN (123456) */}
          {overlay === 'upi_pin' && (
            <div className="fixed inset-0 z-50 min-h-[100dvh] bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 pb-[env(safe-area-inset-bottom)]">
              <div className="w-full max-w-[388px] max-h-[85dvh] overflow-y-auto bg-white rounded-3xl p-6 space-y-4 shadow-2xl">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-base font-bold text-obsidian">Enter 6-Digit UPI PIN</h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Paying ₹{formattedAmount} to {merchantName}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setOverlay('none')}
                    className="text-xs font-medium text-slate-500 hover:text-slate-800"
                  >
                    Cancel
                  </button>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-4">
                  <div
                    className="flex justify-between gap-2 cursor-text"
                    onClick={focusActiveUpiPinBox}
                  >
                    {upiPinDigits.map((digit, idx) => (
                      <input
                        key={idx}
                        id={`upi-pin-box-${idx}`}
                        type="tel"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        autoComplete="off"
                        maxLength={6}
                        value={digit}
                        style={{ WebkitTextSecurity: 'disc' } as React.CSSProperties}
                        onChange={(e) => handleUpiPinChange(idx, e.target.value)}
                        onPaste={(e) => {
                          const pasted = e.clipboardData.getData('text');
                          if (pasted) {
                            e.preventDefault();
                            handleUpiPinChange(idx, pasted);
                          }
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Backspace' && !digit && idx > 0) {
                            document.getElementById(`upi-pin-box-${idx - 1}`)?.focus();
                          }
                        }}
                        className="w-11 h-12 text-center text-xl font-bold bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-obsidian"
                        aria-label={`UPI PIN digit ${idx + 1}`}
                      />
                    ))}
                  </div>

                  {upiPinError && (
                    <p className="text-xs text-crimson font-medium text-center">{upiPinError}</p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleVerifyUpiPin}
                  disabled={submittingPayment}
                  className="w-full py-3.5 rounded-2xl bg-obsidian hover:bg-obsidian-light text-white font-semibold text-sm transition-colors disabled:opacity-60"
                >
                  {submittingPayment ? 'Authorizing...' : `Verify & Pay ₹${formattedAmount}`}
                </button>
              </div>
            </div>
          )}

          {/* OVERLAY A: Timeout Recovery */}
          {overlay === 'timeout' && (
            <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end justify-center">
              <div className="w-full max-w-[420px] bg-white rounded-t-3xl p-6 space-y-4 shadow-2xl animate-in slide-in-from-bottom duration-200">
                <div className="bg-amber-soft border border-amber-border rounded-2xl p-4 space-y-3">
                  <div className="flex items-center gap-2.5">
                    <AlertTriangle className="h-5 w-5 text-amber flex-shrink-0" />
                    <h3 className="text-sm font-bold text-amber-900">
                      Timeout Recovery – Polling Status
                    </h3>
                  </div>
                  <ProgressBar progress={pollProgress} variant="amber" animate />
                  <p className="text-xs text-amber-800 leading-relaxed">
                    Weak Network — Verifying your payment... Please do not pay again.
                  </p>
                </div>

                <button
                  type="button"
                  disabled
                  className="w-full py-3.5 rounded-2xl bg-slate-100 text-slate-500 font-semibold text-sm cursor-not-allowed flex items-center justify-center gap-2"
                >
                  <Lock className="h-4 w-4" />
                  Pay ₹{formattedAmount} (Locked)
                </button>
              </div>
            </div>
          )}

          {/* OVERLAY B: Step-Up Verification (4-Digit Security PIN) */}
          {overlay === 'pin' && (
            <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end justify-center">
              <div className="w-full max-w-[420px] bg-white rounded-t-3xl p-6 space-y-4 shadow-2xl">
                <div className="bg-amber-soft border border-amber-border rounded-2xl p-4 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="h-5 w-5 text-amber" />
                      <h3 className="text-sm font-bold text-amber-900">
                        Step-Up Verification
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setOverlay('none')}
                      className="text-xs font-medium text-amber-800 hover:underline"
                    >
                      Cancel
                    </button>
                  </div>

                  <p className="text-xs text-amber-900 font-medium">
                    Enter 4-Digit Security PIN (Demo PIN: 1234 or 4819)
                  </p>

                  <div className="flex justify-center gap-3">
                    {pinDigits.map((digit, idx) => (
                      <input
                        key={idx}
                        id={`pin-box-${idx}`}
                        type="password"
                        inputMode="numeric"
                        maxLength={1}
                        value={digit}
                        onChange={(e) => handlePinChange(idx, e.target.value)}
                        className="w-12 h-12 text-center text-xl font-bold bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-obsidian"
                        aria-label={`PIN digit ${idx + 1}`}
                      />
                    ))}
                  </div>

                  {pinError && (
                    <p className="text-xs text-crimson font-medium text-center">{pinError}</p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleVerifyPin}
                  disabled={verifyingPin}
                  className="w-full py-3.5 rounded-2xl bg-obsidian hover:bg-obsidian-light text-white font-semibold text-sm transition-colors"
                >
                  {verifyingPin ? 'Verifying...' : `Verify & Pay ₹${formattedAmount}`}
                </button>
              </div>
            </div>
          )}

          {/* OVERLAY C: Payment Blocked Before Debit */}
          {overlay === 'blocked' && (
            <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end justify-center">
              <div className="w-full max-w-[420px] bg-white rounded-t-3xl p-6 space-y-4 shadow-2xl">
                <div className="bg-crimson-soft border border-crimson-border rounded-2xl p-4 space-y-3">
                  <div className="flex items-center gap-2.5">
                    <ShieldAlert className="h-5 w-5 text-crimson flex-shrink-0" />
                    <h3 className="text-sm font-bold text-red-900">
                      Payment Blocked Before Debit
                    </h3>
                  </div>
                  <p className="text-xs font-medium text-red-800">
                    SentinelPay AI halted this transfer to prevent fraud
                  </p>
                  <ul className="space-y-1.5 text-xs text-red-800 list-disc pl-5">
                    {blockReasons.map((reason, idx) => (
                      <li key={idx}>{reason}</li>
                    ))}
                  </ul>
                  <div className="pt-2 border-t border-crimson-border/60 flex items-center justify-between text-[11px] text-red-900">
                    <span className="font-mono truncate">{merchantUpi}</span>
                    <span className="font-mono font-semibold shrink-0">
                      DECLINE • {riskScoreDisplay.toFixed(2)} • {latencyDisplay} ms
                    </span>
                  </div>
                </div>

                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setOverlay('none');
                      router.push('/app/guard');
                    }}
                    className="flex-1 py-3.5 rounded-2xl bg-white border border-slate-300 hover:bg-slate-50 text-obsidian font-semibold text-sm transition-colors"
                  >
                    Dismiss & Review Devices
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* NORMAL APPROVAL RECEIPT */}
          {overlay === 'success' && (
            <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end justify-center">
              <div className="w-full max-w-[420px] bg-white rounded-t-3xl p-6 space-y-5 shadow-2xl">
                <div className="text-center space-y-2">
                  <div className="h-14 w-14 rounded-full bg-emerald-soft text-emerald mx-auto flex items-center justify-center">
                    <CheckCircle2 className="h-8 w-8" />
                  </div>
                  <h3 className="text-lg font-bold text-obsidian">Payment Successful</h3>
                  <p className="text-3xl font-extrabold text-obsidian tabular-nums">
                    ₹{formattedAmount}
                  </p>
                  <p className="text-xs text-slate-500">
                    Paid to {merchantName} ({merchantUpi})
                  </p>
                </div>

                <div className="bg-emerald-soft border border-emerald-border rounded-2xl p-3.5 space-y-1.5 text-xs text-emerald-900">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 font-semibold">
                      <Shield className="h-4 w-4 text-emerald" />
                      Live AI Check Proof • APPROVE
                    </span>
                    <span className="font-mono font-semibold">{latencyDisplay} ms</span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-emerald-800">
                    <span className="font-mono truncate">{merchantUpi}</span>
                    <span className="font-mono shrink-0">Score {riskScoreDisplay.toFixed(2)}</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setOverlay('none');
                      router.push('/app/history');
                    }}
                    className="py-3 rounded-2xl border border-slate-200 font-semibold text-sm text-slate-700 hover:bg-slate-50"
                  >
                    View History
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOverlay('none');
                      router.push('/app');
                    }}
                    className="py-3 rounded-2xl bg-obsidian text-white font-semibold text-sm hover:bg-obsidian-light"
                  >
                    Done
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
  );
}

export default function PayPage() {
  return (
    <Suspense
      fallback={
        <div className="p-6 text-sm text-slate-500">Loading transfer sheet...</div>
      }
    >
      <PayContent />
    </Suspense>
  );
}
