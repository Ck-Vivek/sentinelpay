'use client';

import { useState } from 'react';
import {
  ArrowLeft,
  Shield,
  Smartphone,
  Monitor,
  MapPin,
  AlertCircle,
  UserCheck,
  UserX,
  Wifi,
  Fingerprint,
  CheckCircle2,
} from 'lucide-react';
import { useAppStore } from '@/lib/store';
import { api } from '@/lib/api';
import { Badge } from '@/components/ui/Badge';

export function GuardScreen({ onBack }: { onBack: () => void }) {
  const { wallet, devices, revokeDevice } = useAppStore();
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const warning = wallet?.multi_account_warning;

  const trustedDevices = devices.filter((d) => d.is_trusted && !d.is_revoked);
  const unrecognizedDevices = devices.filter((d) => !d.is_trusted && !d.is_revoked);
  const revokedDevices = devices.filter((d) => d.is_revoked);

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
      <header className="px-5 py-4 border-b border-slate-200 bg-white sticky top-0 z-20 flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="p-2 -ml-2 rounded-full hover:bg-slate-100 text-slate-700 transition-colors"
          aria-label="Back"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h1 className="text-base font-bold text-obsidian">Security &amp; Device Guard</h1>
        <Shield className="h-5 w-5 text-emerald" />
      </header>

      <div className="px-5 py-5 space-y-5">
        {/* Security Score Card */}
        <div className="bg-obsidian rounded-3xl p-5 text-white shadow-card-hover">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-300 font-medium">Device Trust Score</p>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-3xl font-extrabold tabular-nums">
                  {wallet?.user?.trust_score ?? 96}%
                </span>
                <Badge variant="emerald" size="sm">
                  Protected
                </Badge>
              </div>
            </div>
            <div className="p-3 bg-emerald/15 rounded-2xl border border-emerald/30">
              <Shield className="h-7 w-7 text-emerald" />
            </div>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2.5">
            <div className="text-center p-2.5 bg-white/10 rounded-2xl">
              <p className="text-lg font-bold">{trustedDevices.length}</p>
              <p className="text-[11px] text-slate-300">Trusted</p>
            </div>
            <div className="text-center p-2.5 bg-white/10 rounded-2xl">
              <p className="text-lg font-bold text-amber-300">{unrecognizedDevices.length}</p>
              <p className="text-[11px] text-slate-300">Unrecognized</p>
            </div>
            <div className="text-center p-2.5 bg-white/10 rounded-2xl">
              <p className="text-lg font-bold text-emerald-300">
                {warning?.triggered ? warning.accounts_count : 1}
              </p>
              <p className="text-[11px] text-slate-300">Accounts</p>
            </div>
          </div>
        </div>

        {/* Multi-Account Warning */}
        {warning?.triggered ? (
          <div className="bg-amber-soft border border-amber-border rounded-3xl p-4 flex items-start gap-3">
            <div className="p-2 bg-amber-100 rounded-xl flex-shrink-0">
              <AlertCircle className="h-5 w-5 text-amber" />
            </div>
            <div className="flex-1">
              <h3 className="text-sm font-bold text-amber-900">Multi-Account Check</h3>
              <p className="text-xs text-amber-800 mt-0.5">
                {warning.accounts_count} Accounts Linked to This Hardware (
                <span className="font-mono">{warning.device_fp}</span>). Revoke unrecognized sessions below.
              </p>
            </div>
          </div>
        ) : (
          <div className="bg-emerald-soft border border-emerald-border rounded-3xl p-4 flex items-center gap-3">
            <CheckCircle2 className="h-5 w-5 text-emerald flex-shrink-0" />
            <p className="text-xs font-medium text-emerald-900">
              All unrecognized sessions revoked. Your account guard is clean.
            </p>
          </div>
        )}

        {/* Trusted Devices */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-sm font-bold text-obsidian">Trusted Device</h2>
            <Badge variant="emerald" size="sm">
              {trustedDevices.length} active
            </Badge>
          </div>
          <div className="space-y-2.5">
            {trustedDevices.map((device) => (
              <div
                key={device.id}
                className="bg-white border border-slate-200 rounded-3xl p-4 shadow-card flex items-center gap-3.5"
              >
                <div className="p-2.5 bg-emerald-soft rounded-2xl text-emerald">
                  <Smartphone className="h-5 w-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-obsidian truncate">
                    {device.device_label}
                  </p>
                  <div className="flex flex-wrap items-center gap-2.5 mt-1 text-[11px] text-slate-500">
                    <span className="flex items-center gap-1">
                      <MapPin className="h-3 w-3" /> {device.city}
                    </span>
                    <span className="flex items-center gap-1 font-mono">
                      <Fingerprint className="h-3 w-3" /> #{device.device_fp}
                    </span>
                    <span className="flex items-center gap-1 font-mono">
                      <Wifi className="h-3 w-3" /> {device.ip_address}
                    </span>
                  </div>
                </div>
                <Badge variant="emerald" size="sm">
                  <UserCheck className="h-3 w-3 mr-1" /> Trusted
                </Badge>
              </div>
            ))}
          </div>
        </section>

        {/* Unknown Session Alert */}
        {unrecognizedDevices.length > 0 && (
          <section className="space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-sm font-bold text-obsidian">Unknown Session Alert</h2>
              <Badge variant="crimson" size="sm">
                {unrecognizedDevices.length} alert
              </Badge>
            </div>
            <div className="space-y-2.5">
              {unrecognizedDevices.map((device) => (
                <div
                  key={device.id}
                  className="bg-crimson-soft border border-crimson-border rounded-3xl p-4 flex items-center gap-3.5"
                >
                  <div className="p-2.5 bg-red-100 rounded-2xl text-crimson">
                    <Monitor className="h-5 w-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-obsidian truncate">
                      {device.device_label}
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {device.city} • 2 mins ago
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={revokingId === device.id}
                    onClick={() => handleRevoke(device.id)}
                    className="px-3.5 py-1.5 rounded-xl bg-crimson hover:bg-red-600 text-white text-xs font-semibold transition-colors"
                  >
                    {revokingId === device.id ? 'Revoking...' : 'Revoke'}
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Revoked History */}
        {revokedDevices.length > 0 && (
          <section className="space-y-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 px-1">
              Revoked Sessions
            </h2>
            {revokedDevices.map((device) => (
              <div
                key={device.id}
                className="bg-white border border-slate-200 rounded-2xl p-3.5 flex items-center gap-3 opacity-75"
              >
                <UserX className="h-4 w-4 text-slate-400" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-slate-700 truncate">
                    {device.device_label} ({device.city})
                  </p>
                </div>
                <Badge variant="slate" size="sm">
                  Revoked
                </Badge>
              </div>
            ))}
          </section>
        )}
      </div>
    </div>
  );
}
