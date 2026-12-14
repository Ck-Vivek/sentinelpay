'use client';

import { ReactNode, useCallback, useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Bell, MapPin } from 'lucide-react';
import { BottomNav } from '@/components/layout/BottomNav';
import { Avatar } from '@/components/ui/Avatar';
import { useAppStore } from '@/lib/store';
import { api } from '@/lib/api';
import { getDeviceFingerprint, getDeviceLabel } from '@/lib/fingerprint';

let hasResetOnPageLoad = false;

export default function ConsumerAppLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { wallet, setWallet, setDevices, setTransactions } = useAppStore();
  const city = wallet?.user?.last_city ?? 'Bengaluru';
  const warning = wallet?.multi_account_warning;

  const hideBottomNav =
    pathname.startsWith('/app/pay') || pathname.startsWith('/app/scan');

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

  useEffect(() => {
    syncAll();

    const handleFocus = () => {
      syncAll();
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncAll();
      }
    };

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [syncAll]);

  return (
    <div className="min-h-[100dvh] bg-[#EEF2F6] flex justify-center">
      <div className="max-w-[420px] w-full mx-auto min-h-[100dvh] bg-[#F8FAFC] shadow-xl border-x border-slate-200 flex flex-col relative">
        <header className="px-4 py-2.5 border-b border-slate-200 bg-white/95 backdrop-blur sticky top-0 z-30 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => router.push('/app')}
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
              {warning?.triggered && (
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
        </header>

        <div className="flex-1 flex flex-col min-h-0">{children}</div>
        {!hideBottomNav && <BottomNav />}
      </div>
    </div>
  );
}
