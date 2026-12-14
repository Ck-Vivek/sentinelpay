'use client';

import { useState } from 'react';
import { cn } from '@/lib/utils';
import { 
  Shield, 
  Smartphone, 
  Monitor, 
  MapPin, 
  Clock,
  AlertCircle,
  CheckCircle2,
  UserCheck,
  Wifi,
  Fingerprint,
  Lock,
  Settings,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useAppStore } from '@/lib/store';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ToggleSwitch } from '@/components/ui/ToggleSwitch';

export default function GuardPage() {
  const router = useRouter();
  const {
    wallet,
    devices,
    revokeDevice,
    biometricLock,
    setBiometricLock,
  } = useAppStore();
  const [revokeToast, setRevokeToast] = useState<string | null>(null);
  const warning = wallet?.multi_account_warning;

  const trustedDevices = devices.filter((d) => d.is_trusted && !d.is_revoked);
  const unrecognizedDevices = devices.filter((d) => !d.is_trusted && !d.is_revoked);

  const handleRevoke = (deviceId: string, label: string) => {
    revokeDevice(deviceId);
    setRevokeToast(`Session "${label}" revoked and blocked from future payments.`);
    setTimeout(() => setRevokeToast(null), 4000);
  };

  return (
    <div className="flex-1 overflow-y-auto pb-24">
      {/* Header */}
      <header className="px-6 py-4 border-b border-slate-200 bg-white/80 backdrop-blur sticky top-0 z-10 flex items-center justify-between">
        <button onClick={() => router.back()} className="btn-ghost p-2" aria-label="Back">
          <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <h1 className="text-lg font-semibold text-slate-900">Security Guard</h1>
        <Shield className="h-6 w-6 text-slate-500" />
      </header>

      <div className="px-5 py-4 space-y-6">
        {revokeToast && (
          <div className="rounded-2xl bg-emerald-soft border border-emerald-border px-4 py-3 text-xs font-medium text-emerald-900 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald shrink-0" />
            <span>{revokeToast}</span>
          </div>
        )}
        {/* Security Score */}
        <div className="card-lg p-6 bg-gradient-to-r from-emerald-50 to-blue-50 border-emerald-100">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-500 mb-1">Security Score</p>
              <div className="flex items-baseline gap-2">
                <span className="text-4xl font-bold text-emerald-700">{wallet?.user?.trust_score ?? 96}%</span>
                <Badge variant="emerald" size="sm">Excellent</Badge>
              </div>
            </div>
            <div className="p-4 bg-white/50 rounded-2xl">
              <Shield className="h-10 w-10 text-emerald" />
            </div>
          </div>
          
          <div className="mt-6 grid grid-cols-3 gap-4">
            <div className="text-center p-3 bg-white/50 rounded-xl">
              <p className="text-2xl font-bold text-emerald-700">{trustedDevices.length}</p>
              <p className="text-xs text-slate-500">Trusted Devices</p>
            </div>
            <div className="text-center p-3 bg-white/50 rounded-xl">
              <p className="text-2xl font-bold text-amber-700">{unrecognizedDevices.length}</p>
              <p className="text-xs text-slate-500">Unrecognized</p>
            </div>
            <div className="text-center p-3 bg-white/50 rounded-xl">
              <p className="text-2xl font-bold text-crimson-700">
                {warning?.triggered ? warning.accounts_count : 0}
              </p>
              <p className="text-xs text-slate-500">Multi-Account</p>
            </div>
          </div>
        </div>

        {/* Multi-Account Warning */}
        {warning?.triggered && (
          <div className="card-lg p-4 bg-amber-50 border-amber-100">
            <div className="flex items-start gap-3">
              <div className="p-2 bg-amber-100 rounded-xl">
                <AlertCircle className="h-5 w-5 text-amber" />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-amber-900">Multi-Account Device Detected</h3>
                <p className="text-sm text-amber-800 mt-1">
                  Device <code className="bg-amber-100 px-1.5 py-0.5 rounded text-amber-900 font-mono text-xs">{warning.device_fp}</code> has {warning.accounts_count} accounts linked.
                </p>
              </div>
              <Badge variant="amber" size="sm">Review Required</Badge>
            </div>
          </div>
        )}

        {/* Trusted Devices */}
        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-lg font-semibold text-slate-900">Trusted Devices</h2>
            <Badge variant="emerald" size="sm">{trustedDevices.length} active</Badge>
          </div>
          <div className="space-y-3">
            {trustedDevices.map((device) => (
              <div key={device.id} className="card p-4 flex items-center gap-4">
                <div className="p-3 bg-emerald-100 rounded-xl">
                  <Smartphone className="h-6 w-6 text-emerald" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-slate-900 truncate">{device.device_label}</p>
                  <div className="flex items-center gap-3 mt-1 text-sm text-slate-500">
                    <span className="flex items-center gap-1">
                      <Fingerprint className="h-3 w-3" /> {device.device_fp}
                    </span>
                    <span className="flex items-center gap-1">
                      <MapPin className="h-3 w-3" /> {device.city}
                    </span>
                    <span className="flex items-center gap-1">
                      <Wifi className="h-3 w-3" /> {device.ip_address}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="emerald" size="sm">
                    <UserCheck className="h-3 w-3 mr-1" /> Trusted
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Unrecognized Devices */}
        {unrecognizedDevices.length > 0 && (
          <section>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-semibold text-slate-900">Unrecognized Sessions</h2>
              <Badge variant="crimson" size="sm">{unrecognizedDevices.length} alert</Badge>
            </div>
            <div className="space-y-3">
              {unrecognizedDevices.map((device) => (
                <div
                  key={device.id}
                  className="card p-4 flex items-start justify-between gap-3 bg-crimson-50 border-crimson-100"
                >
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <div className="p-2.5 bg-crimson-100 rounded-xl shrink-0">
                      <Monitor className="h-5 w-5 text-crimson" />
                    </div>
                    <div className="flex-1 min-w-0 space-y-0.5">
                      <p className="font-semibold text-sm text-slate-900 truncate">
                        {device.device_label}
                      </p>
                      <p className="text-xs text-slate-600 truncate">
                        {device.city} • {device.ip_address}
                      </p>
                      <p className="text-[11px] text-slate-400 truncate">
                        {new Date(device.last_seen_at).toLocaleString('en-IN')}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <Badge variant="crimson" size="sm">
                      <AlertCircle className="h-3 w-3 mr-1" /> Unrecognized
                    </Badge>
                    <Button
                      variant="crimson"
                      size="sm"
                      className="shrink-0"
                      onClick={() => handleRevoke(device.id, device.device_label)}
                    >
                      Revoke
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Security Features */}
        <section>
          <h2 className="text-lg font-semibold text-slate-900 mb-3">Security Features</h2>
          <div className="space-y-3">
            <div className="card p-4 flex items-center gap-4">
              <div className="p-3 bg-blue-100 rounded-xl">
                <Shield className="h-6 w-6 text-blue-600" />
              </div>
              <div className="flex-1">
                <p className="font-medium text-slate-900">AI Fraud Detection</p>
                <p className="text-sm text-slate-500">Real-time risk scoring on every transaction</p>
              </div>
              <Badge variant="emerald" size="sm">Active</Badge>
            </div>
            
            <div className="card p-4 flex items-center gap-4">
              <div className="p-3 bg-purple-100 rounded-xl">
                <Fingerprint className="h-6 w-6 text-purple-600" />
              </div>
              <div className="flex-1">
                <p className="font-medium text-slate-900">Device Fingerprinting</p>
                <p className="text-sm text-slate-500">Unique device identification & trust scoring</p>
              </div>
              <Badge variant="emerald" size="sm">Active</Badge>
            </div>
            
            <div className="card p-4 flex items-center gap-4">
              <div className="p-3 bg-amber-100 rounded-xl">
                <MapPin className="h-6 w-6 text-amber-600" />
              </div>
              <div className="flex-1">
                <p className="font-medium text-slate-900">Impossible Travel Detection</p>
                <p className="text-sm text-slate-500">Geo-velocity anomaly detection</p>
              </div>
              <Badge variant="emerald" size="sm">Active</Badge>
            </div>
            
            <div className="card p-4 flex items-center gap-4">
              <div className="p-3 bg-emerald-100 rounded-xl">
                <UserCheck className="h-6 w-6 text-emerald-600" />
              </div>
              <div className="flex-1">
                <p className="font-medium text-slate-900">Step-Up PIN Verification</p>
                <p className="text-sm text-slate-500">Additional auth for high-risk transactions</p>
              </div>
              <Badge variant="emerald" size="sm">Active</Badge>
            </div>
            
            <div className="card p-4 flex items-center gap-4">
              <div className="p-3 bg-orange-100 rounded-xl shrink-0">
                <Lock className="h-6 w-6 text-orange-600" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-slate-900">Biometric Lock</p>
                <p className="text-sm text-slate-500">Face ID / Fingerprint for app access</p>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <Badge variant={biometricLock ? 'emerald' : 'slate'} size="sm">
                  {biometricLock ? 'Enabled' : 'Disabled'}
                </Badge>
                <ToggleSwitch
                  id="biometric-lock-guard"
                  checked={biometricLock}
                  onChange={(e) => setBiometricLock(e.target.checked)}
                  aria-label="Biometric Lock"
                />
              </div>
            </div>
            
            <div className="card p-4 flex items-center gap-4">
              <div className="p-3 bg-indigo-100 rounded-xl">
                <Settings className="h-6 w-6 text-indigo-600" />
              </div>
              <div className="flex-1">
                <p className="font-medium text-slate-900">UPI PIN & Limits</p>
                <p className="text-sm text-slate-500">Manage your UPI PIN and transaction limits</p>
              </div>
              <Button variant="ghost" size="sm">Manage</Button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}