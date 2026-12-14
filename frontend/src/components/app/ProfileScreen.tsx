'use client';

import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Fingerprint,
  KeyRound,
  Landmark,
  Monitor,
  Smartphone,
} from 'lucide-react';
import { useAppStore } from '@/lib/store';
import { api } from '@/lib/api';
import { Avatar } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { ToggleSwitch } from '@/components/ui/ToggleSwitch';
import { Shimmer } from '@/components/ui/Shimmer';

export function ProfileScreen({ onBack }: { onBack: () => void }) {
  const {
    wallet,
    devices,
    revokeDevice,
    biometricLock,
    setBiometricLock,
  } = useAppStore();
  const [loading, setLoading] = useState(true);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [pinModalOpen, setPinModalOpen] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setLoading(false), 300);
    return () => clearTimeout(t);
  }, []);

  const name = wallet?.user?.name ?? 'Arjun Kumar';
  const upiId = wallet?.user?.upi_id ?? 'arjun@oksentinel';
  const phone = wallet?.user?.phone ?? '+91 98765 43210';
  const warning = wallet?.multi_account_warning;

  const trustedDevice = devices.find((d) => d.is_trusted && !d.is_revoked);
  const unknownSession = devices.find((d) => !d.is_trusted && !d.is_revoked);

  const handleRevoke = async (deviceId: string) => {
    setRevokingId(deviceId);
    try {
      await api.revokeDevice(deviceId);
    } catch {
      // Offline fallback still revokes cleanly
    } finally {
      revokeDevice(deviceId);
      setRevokingId(null);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto pb-24 bg-alabaster">
      {/* Header */}
      <header className="px-5 py-4 border-b border-slate-200 bg-white sticky top-0 z-20 flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          className="p-2 -ml-2 rounded-full hover:bg-slate-100 text-slate-700 transition-colors"
          aria-label="Back"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h1 className="text-base font-bold text-obsidian">My Profile &amp; Settings</h1>
      </header>

      {loading ? (
        <div className="px-5 py-5 space-y-4">
          <Shimmer className="h-24 w-full rounded-3xl" />
          <Shimmer className="h-36 w-full rounded-3xl" />
          <Shimmer className="h-64 w-full rounded-3xl" />
        </div>
      ) : (
        <div className="px-5 py-5 space-y-5">
          {/* User Profile Header */}
          <div className="bg-white border border-slate-200 rounded-3xl p-4 shadow-card flex items-center gap-4">
            <Avatar name={name} size="lg" />
            <div className="flex-1 min-w-0">
              <h2 className="text-lg font-bold text-obsidian truncate">{name}</h2>
              <p className="text-xs font-mono text-slate-600">{upiId}</p>
              <p className="text-xs text-slate-400 mt-0.5">{phone}</p>
            </div>
            <Badge variant="emerald" size="sm">
              <CheckCircle2 className="h-3 w-3 mr-1" /> Verified
            </Badge>
          </div>

          {/* Linked Bank Accounts */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 px-1">
              Linked Bank Accounts
            </h3>
            <div className="bg-white border border-slate-200 rounded-3xl shadow-card divide-y divide-slate-100 overflow-hidden">
              {(wallet.linked_banks || []).map((bank) => (
                <div
                  key={bank.bank_name}
                  className="px-4 py-3.5 flex items-center gap-3.5"
                >
                  <div className="h-10 w-10 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center flex-shrink-0">
                    <Landmark className="h-5 w-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-obsidian">{bank.bank_name}</p>
                    <p className="text-xs text-slate-500 font-mono">{bank.masked_account}</p>
                  </div>
                  {bank.primary && (
                    <Badge variant="emerald" size="sm">
                      Primary
                    </Badge>
                  )}
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                </div>
              ))}
            </div>
          </section>

          {/* Security & Device Guard */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 px-1">
              Security &amp; Device Guard
            </h3>

            <div className="bg-white border border-slate-200 rounded-3xl shadow-card divide-y divide-slate-100 overflow-hidden">
              {/* Multi-Account Check */}
              <div className="px-4 py-3.5 flex items-center gap-3.5">
                <div className="h-10 w-10 rounded-2xl bg-amber-soft text-amber flex items-center justify-center flex-shrink-0">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-obsidian">Multi-Account Check</p>
                  <p className="text-xs text-amber-800">
                    {warning?.triggered
                      ? `${warning.accounts_count} Accounts Linked to This Hardware`
                      : 'All multi-account alerts resolved'}
                  </p>
                </div>
                <ChevronRight className="h-4 w-4 text-slate-400" />
              </div>

              {/* Trusted Device */}
              {trustedDevice && (
                <div className="px-4 py-3.5 flex items-center gap-3.5">
                  <div className="h-10 w-10 rounded-2xl bg-slate-100 text-slate-700 flex items-center justify-center flex-shrink-0">
                    <Smartphone className="h-5 w-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-obsidian">Trusted Device</p>
                    <p className="text-xs text-slate-500 truncate">
                      {trustedDevice.device_label} • {trustedDevice.city}, #{trustedDevice.device_fp}
                    </p>
                  </div>
                  <Badge variant="emerald" size="sm">
                    Trusted
                  </Badge>
                </div>
              )}

              {/* Unknown Session Alert */}
              {unknownSession ? (
                <div className="px-4 py-3.5 flex items-center gap-3.5 bg-crimson-soft/60">
                  <div className="h-10 w-10 rounded-2xl bg-crimson-soft text-crimson border border-crimson-border flex items-center justify-center flex-shrink-0">
                    <Monitor className="h-5 w-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-obsidian">
                      Unknown Session Alert
                    </p>
                    <p className="text-xs text-slate-600 truncate">
                      {unknownSession.device_label} • {unknownSession.city}, 2 mins ago
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={revokingId === unknownSession.id}
                    onClick={() => handleRevoke(unknownSession.id)}
                    className="px-3.5 py-1.5 rounded-xl bg-crimson hover:bg-red-600 text-white text-xs font-semibold transition-colors flex-shrink-0"
                  >
                    {revokingId === unknownSession.id ? 'Revoking...' : 'Revoke'}
                  </button>
                </div>
              ) : (
                <div className="px-4 py-3.5 flex items-center gap-3.5 bg-emerald-soft/40">
                  <div className="h-10 w-10 rounded-2xl bg-emerald-soft text-emerald flex items-center justify-center flex-shrink-0">
                    <CheckCircle2 className="h-5 w-5" />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-obsidian">No Unknown Sessions</p>
                    <p className="text-xs text-emerald-800">
                      Suspicious Chrome Web session has been revoked.
                    </p>
                  </div>
                </div>
              )}

              {/* Biometric Lock */}
              <div className="px-4 py-3.5 flex items-center justify-between gap-3.5">
                <div className="flex items-center gap-3.5">
                  <div className="h-10 w-10 rounded-2xl bg-slate-100 text-slate-700 flex items-center justify-center flex-shrink-0">
                    <Fingerprint className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-obsidian">Biometric Lock</p>
                    <p className="text-xs text-slate-500">
                      Require fingerprint before UPI debit
                    </p>
                  </div>
                </div>
                <ToggleSwitch
                  label=""
                  checked={biometricLock}
                  onChange={(e) => setBiometricLock(e.target.checked)}
                  aria-label="Biometric Lock"
                />
              </div>

              {/* UPI PIN & Limits */}
              <button
                type="button"
                onClick={() => setPinModalOpen((v) => !v)}
                className="w-full px-4 py-3.5 flex items-center gap-3.5 text-left hover:bg-slate-50 transition-colors"
              >
                <div className="h-10 w-10 rounded-2xl bg-slate-100 text-slate-700 flex items-center justify-center flex-shrink-0">
                  <KeyRound className="h-5 w-5" />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-semibold text-obsidian">UPI PIN &amp; Limits</p>
                  <p className="text-xs text-slate-500">
                    Daily limit ₹1,00,000 • Step-Up above ₹5,000
                  </p>
                </div>
                <ChevronRight className="h-4 w-4 text-slate-400" />
              </button>

              {pinModalOpen && (
                <div className="px-4 py-3 bg-slate-50 text-xs text-slate-600">
                  Demo Step-Up PINs enabled: <span className="font-mono font-semibold text-obsidian">1234</span> or{' '}
                  <span className="font-mono font-semibold text-obsidian">4819</span>.
                </div>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
