'use client';

import { ReactNode, useCallback, useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Bell, MapPin, ShieldAlert } from 'lucide-react';
import { BottomNav } from '@/components/layout/BottomNav';
import { Avatar } from '@/components/ui/Avatar';
import { useAppStore } from '@/lib/store';
import { api } from '@/lib/api';
import { getDeviceFingerprint, getDeviceLabel } from '@/lib/fingerprint';

let hasResetOnPageLoad = false;

export default function ConsumerAppLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    wallet,
    setWallet,
    setDevices,
    setTransactions,
    currentAuthSession,
    setCurrentAuthSession,
    setAuthSessions,
    unreadAuthAlerts,
    setUnreadAuthAlerts,
    setFlaggedLoginEvents,
  } = useAppStore();

  const [authChecked, setAuthChecked] = useState(false);

  const isLoginPage = pathname.startsWith('/app/login');
  const hideBottomNav =
    isLoginPage || pathname.startsWith('/app/pay') || pathname.startsWith('/app/scan');

  const city = wallet?.user?.last_city ?? 'Bengaluru';
  const warning = wallet?.multi_account_warning;

  const syncAll = useCallback(async () => {
    try {
      if (!hasResetOnPageLoad) {
        hasResetOnPageLoad = true;
        await api.resetDemo();
      }

      const fp = getDeviceFingerprint();
      const label = getDeviceLabel();
      await api.registerDevice({
        device_fp: fp,
        device_label: label,
        city: 'Bengaluru',
      });

      const [walletData, devicesData, txData] = await Promise.all([
        api.getWallet(),
        api.getDevices(),
        api.getTransactions(),
      ]);
      if (walletData?.user) setWallet(walletData);
      if (Array.isArray(devicesData?.devices) && devicesData.devices.length > 0) {
        setDevices(devicesData.devices as typeof walletData.devices);
      }
      if (Array.isArray(txData?.transactions) && txData.transactions.length > 0) {
        setTransactions(txData.transactions);
      }
    } catch {
      // Backend offline: store retains local state
    }
  }, [setWallet, setDevices, setTransactions]);

  const pollAuthSessions = useCallback(async () => {
    if (typeof window === 'undefined') return;
    const token = window.localStorage.getItem('sp_session_token');
    if (!token) {
      if (!isLoginPage) {
        router.replace('/app/login');
      }
      return;
    }

    try {
      const data = await api.getAuthSessions(token);
      setAuthSessions(data.sessions || []);
      setCurrentAuthSession(data.current_session || null);
      setUnreadAuthAlerts(data.unread_alerts || []);
      setFlaggedLoginEvents(data.flagged_login_events || []);

      if (data.current_status === 'REVOKED') {
        window.localStorage.removeItem('sp_session_token');
        window.localStorage.removeItem('sp_session_id');
        window.localStorage.removeItem('sp_user_email');
        window.localStorage.setItem(
          'sp_revoked_reason',
          "You were logged out — session revoked by Arjun Kumar's primary device."
        );
        setCurrentAuthSession(null);
        router.replace('/app/login?revoked=1');
      }
    } catch {
      // Ignore transient network errors during 3s poll
    }
  }, [
    isLoginPage,
    router,
    setAuthSessions,
    setCurrentAuthSession,
    setFlaggedLoginEvents,
    setUnreadAuthAlerts,
  ]);

  // Auth gate check
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const token = window.localStorage.getItem('sp_session_token');
    if (!token && !isLoginPage) {
      router.replace('/app/login');
      return;
    }
    setAuthChecked(true);
  }, [isLoginPage, pathname, router]);

  // Wallet / tx sync + 3-second cross-device auth session poller
  useEffect(() => {
    syncAll();

    if (!isLoginPage) {
      pollAuthSessions();
    }

    const authInterval = isLoginPage ? null : setInterval(pollAuthSessions, 3000);

    const handleFocus = () => {
      syncAll();
      if (!isLoginPage) pollAuthSessions();
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncAll();
        if (!isLoginPage) pollAuthSessions();
      }
    };

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      if (authInterval) clearInterval(authInterval);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [isLoginPage, pollAuthSessions, syncAll]);

  const showPrimaryAlert =
    !isLoginPage &&
    Boolean(currentAuthSession?.is_primary) &&
    unreadAuthAlerts.length > 0;

  return (
    <div className="min-h-[100dvh] bg-[#EEF2F6] flex justify-center">
      <div className="max-w-[420px] w-full mx-auto min-h-[100dvh] bg-[#F8FAFC] shadow-xl border-x border-slate-200 flex flex-col relative">
        <header className="px-4 py-2.5 border-b border-slate-200 bg-white/95 backdrop-blur sticky top-0 z-30 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => router.push(isLoginPage ? '/app/login' : '/app')}
            className="flex items-center min-w-0 shrink-0 focus:outline-none"
            aria-label="SentinelPay Home"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand-logo.png"
              alt="SENTINEL PAY"
              className="h-7 w-auto object-contain"
            />
          </button>

          {!isLoginPage && (
            <div className="flex items-center gap-2 shrink-0">
              <span className="hidden xs:inline-flex sm:inline-flex items-center gap-1 px-2 py-1 rounded-full bg-slate-100 text-[11px] font-medium text-slate-600">
                <MapPin className="h-3 w-3 text-emerald" />
                <span>{city}, IN</span>
              </span>
              <button
                type="button"
                onClick={() => router.push('/app/guard')}
                className="relative p-1.5 rounded-full hover:bg-slate-100 text-slate-600 transition-colors"
                aria-label="Security Alerts"
              >
                <Bell className="h-4.5 w-4.5" />
                {(warning?.triggered || unreadAuthAlerts.length > 0) && (
                  <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-amber ring-2 ring-white" />
                )}
              </button>
              <button
                type="button"
                onClick={() => router.push('/app/profile')}
                aria-label="Open profile"
                className="rounded-full ring-2 ring-slate-200 hover:ring-emerald transition-all"
              >
                <Avatar name={wallet?.user?.name ?? 'Arjun Kumar'} size="sm" />
              </button>
            </div>
          )}
        </header>

        {/* Primary Phone Real-Time Security Alert Banner */}
        {showPrimaryAlert && (
          <div className="bg-crimson text-white px-4 py-2.5 flex items-center justify-between gap-2.5 z-20 shadow-md">
            <div className="flex items-center gap-2 min-w-0">
              <ShieldAlert className="h-4 w-4 shrink-0 text-red-100" />
              <p className="text-[11px] font-semibold leading-snug">
                Security Alert: Unofficial mobile logged in using arjunkumar@gmail.com!
              </p>
            </div>
            <button
              type="button"
              onClick={() => router.push('/app/profile')}
              className="px-2.5 py-1 rounded-lg bg-white text-crimson text-[11px] font-bold shrink-0 hover:bg-red-50 transition-colors"
            >
              View / Revoke
            </button>
          </div>
        )}

        <div className="flex-1 flex flex-col min-h-0">
          {!authChecked && !isLoginPage ? (
            <div className="flex-1 flex items-center justify-center p-8">
              <div className="h-7 w-7 rounded-full border-2 border-emerald border-t-transparent animate-spin" />
            </div>
          ) : (
            children
          )}
        </div>
        {!hideBottomNav && <BottomNav />}
      </div>
    </div>
  );
}
