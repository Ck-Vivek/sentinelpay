'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Mail,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Smartphone,
  ArrowRight,
  Eye,
  EyeOff,
} from 'lucide-react';
import { api } from '@/lib/api';
import { getPersistentDeviceId, getReadableDeviceName } from '@/lib/fingerprint';
import { useAppStore } from '@/lib/store';

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const setCurrentAuthSession = useAppStore((s) => s.setCurrentAuthSession);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [revokedMessage, setRevokedMessage] = useState<string | null>(null);
  const [deviceLabel, setDeviceLabel] = useState('Web Browser');
  const [deviceId, setDeviceId] = useState('SP-DEV-...');

  useEffect(() => {
    setDeviceLabel(getReadableDeviceName());
    setDeviceId(getPersistentDeviceId());

    const isRevokedParam = searchParams.get('revoked') === '1';
    try {
      const storedReason = window.localStorage.getItem('sp_revoked_reason');
      if (isRevokedParam || storedReason) {
        setRevokedMessage(
          storedReason ||
            "You were logged out — session revoked by Arjun Kumar's primary device."
        );
        window.localStorage.removeItem('sp_revoked_reason');
      }
      const existingToken = window.localStorage.getItem('sp_session_token');
      if (existingToken && !isRevokedParam) {
        router.replace('/app');
      }
    } catch {
      // Ignore storage errors
    }
  }, [router, searchParams]);

  const fillDemoCredentials = () => {
    setEmail('arjunkumar@gmail.com');
    setPassword('arjun@1234');
    setError(null);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    const cleanPassword = password.trim();
    if (!cleanEmail || !cleanPassword) return;

    setLoading(true);
    setError(null);
    setStatusMessage(null);
    setRevokedMessage(null);

    const payload = {
      email: cleanEmail,
      password: cleanPassword,
      device_id: getPersistentDeviceId(),
      device_name: getReadableDeviceName(),
      user_agent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
      city: 'Bengaluru',
    };

    const completeLogin = (
      sessionToken: string,
      sessionId: string,
      userEmail: string,
      sessionObj: Parameters<typeof setCurrentAuthSession>[0]
    ) => {
      window.localStorage.setItem('sp_session_token', sessionToken);
      window.localStorage.setItem('sp_session_id', sessionId);
      window.localStorage.setItem('sp_user_email', userEmail);
      setCurrentAuthSession(sessionObj);
      router.replace('/app');
    };

    try {
      const resp = await api.authLogin(payload);
      completeLogin(resp.session_token, resp.session_id, resp.user_email, resp);
      return;
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number; data?: { detail?: string } } })
        ?.response?.status;
      const detail = (err as { response?: { data?: { detail?: string } } })?.response?.data
        ?.detail;

      if (status === 401) {
        setError(detail || 'Invalid email or password. Use arjunkumar@gmail.com / arjun@1234.');
        setLoading(false);
        return;
      }

      // Cold-start / network / timeout: retry once if valid demo credentials
      if (cleanEmail === 'arjunkumar@gmail.com' && cleanPassword === 'arjun@1234') {
        setStatusMessage('Waking security server...');
        try {
          const retryResp = await api.authLogin(payload);
          completeLogin(
            retryResp.session_token,
            retryResp.session_id,
            retryResp.user_email,
            retryResp
          );
          return;
        } catch (retryErr: unknown) {
          const retryStatus = (retryErr as { response?: { status?: number } })?.response?.status;
          if (retryStatus === 401) {
            setError('Invalid email or password. Use arjunkumar@gmail.com / arjun@1234.');
            setStatusMessage(null);
            setLoading(false);
            return;
          }

          // Graceful local demo session fallback when backend is still cold-starting
          const localId = `sess-local-${Date.now()}`;
          const localToken = `tok-local-${Date.now()}`;
          completeLogin(localToken, localId, 'arjunkumar@gmail.com', {
            session_id: localId,
            session_token: localToken,
            user_email: 'arjunkumar@gmail.com',
            device_id: payload.device_id,
            device_name: payload.device_name,
            city: 'Bengaluru',
            is_primary: true,
            is_unofficial: false,
            status: 'ACTIVE',
            flag_reason: '',
            created_at: new Date().toISOString(),
            last_seen_at: new Date().toISOString(),
            revoked_at: null,
          });
          return;
        }
      }

      setError(detail || 'Unable to reach security server. Please try again.');
    } finally {
      setStatusMessage(null);
      setLoading(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col justify-between px-5 py-6 bg-[#F8FAFC] min-h-[calc(100dvh-56px)]">
      <div className="space-y-5">
        {revokedMessage && (
          <div className="rounded-2xl bg-crimson-soft border border-crimson-border p-4 flex items-start gap-3">
            <ShieldAlert className="h-5 w-5 text-crimson shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-xs font-bold text-crimson uppercase tracking-wide">
                Remote Session Revoked
              </p>
              <p className="text-xs text-red-900 mt-0.5 leading-relaxed">{revokedMessage}</p>
            </div>
          </div>
        )}

        <div className="space-y-1.5 pt-2">
          <h1 className="text-2xl font-extrabold text-obsidian tracking-tight">
            Sign in to SentinelPay
          </h1>
          <p className="text-xs text-slate-500 leading-relaxed">
            AI-protected UPI wallet with real-time cross-device session guard.
          </p>
        </div>

        <button
          type="button"
          onClick={fillDemoCredentials}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-soft border border-emerald-border text-emerald-800 text-xs font-semibold hover:bg-emerald/15 transition-colors"
        >
          <Sparkles className="h-3.5 w-3.5 text-emerald" />
          Fill Demo Credentials
        </button>

        <form onSubmit={handleLogin} className="bg-white border border-slate-200 rounded-3xl p-5 shadow-card space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Email Address
            </label>
            <div className="relative">
              <Mail className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="arjunkumar@gmail.com"
                autoComplete="email"
                className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 text-sm text-obsidian placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald/30"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                autoComplete="current-password"
                className="w-full pl-10 pr-10 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 text-sm text-obsidian placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald/30"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {error && (
            <p className="text-xs text-crimson font-medium bg-crimson-soft border border-crimson-border rounded-xl px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 rounded-2xl bg-obsidian hover:bg-obsidian-light text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-60 shadow-md"
          >
            {loading ? statusMessage || 'Verifying Device...' : 'Sign In Securely'}
            {!loading && <ArrowRight className="h-4 w-4" />}
          </button>
        </form>

        <div className="rounded-2xl bg-white border border-slate-200 px-4 py-3 flex items-center gap-3">
          <div className="p-2 rounded-xl bg-slate-100 text-slate-600 shrink-0">
            <Smartphone className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-obsidian truncate">{deviceLabel}</p>
            <p className="text-[11px] font-mono text-slate-500 truncate">
              Device ID: {deviceId}
            </p>
          </div>
          <ShieldCheck className="h-4 w-4 text-emerald shrink-0" />
        </div>
      </div>

      <p className="text-center text-[11px] text-slate-400 pt-6">
        Protected by SentinelPay Cross-Device Session Guard
      </p>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Loading login...</div>}>
      <LoginContent />
    </Suspense>
  );
}
