'use client';

import { useState } from 'react';
import { cn } from '@/lib/utils';
import { 
  CreditCard, 
  Shield, 
  Smartphone, 
  Monitor, 
  MapPin, 
  Clock,
  AlertCircle,
  CheckCircle2,
  XCircle,
  Settings,
  ChevronRight,
  Bell,
  Eye,
  EyeOff,
  Lock,
  Shield as ShieldIcon,
  LogOut,
  RotateCcw,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useAppStore } from '@/lib/store';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/utils';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Avatar } from '@/components/ui/Avatar';
import { ToggleSwitch } from '@/components/ui/ToggleSwitch';

const linkedBanks = [
  { name: 'State Bank of India', masked: '•••• 4321', primary: true, icon: CreditCard },
  { name: 'HDFC Bank', masked: '•••• 8821', primary: false, icon: CreditCard },
];

export default function ProfilePage() {
  const router = useRouter();
  const {
    wallet,
    devices,
    toggleBalanceReveal,
    isBalanceRevealed,
    revokeDevice,
    biometricLock,
    setBiometricLock,
    highAmountDemo,
    setHighAmountDemo,
    authSessions,
    setAuthSessions,
    setCurrentAuthSession,
    setUnreadAuthAlerts,
    setFlaggedLoginEvents,
  } = useAppStore();
  const [revokeToast, setRevokeToast] = useState<string | null>(null);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const activeUnrecognized = devices.filter((d) => !d.is_trusted && !d.is_revoked);

  const handleRevoke = (deviceId: string, label: string) => {
    revokeDevice(deviceId);
    setRevokeToast(`Session "${label}" revoked.`);
    setTimeout(() => setRevokeToast(null), 4000);
  };

  const handleRevokeAuthSession = async (sessionId: string, deviceName: string) => {
    setRevokingId(sessionId);
    try {
      await api.revokeAuthSession(sessionId);
      const token =
        typeof window !== 'undefined' ? window.localStorage.getItem('sp_session_token') : null;
      const updated = await api.getAuthSessions(token);
      setAuthSessions(updated.sessions || []);
      setUnreadAuthAlerts(updated.unread_alerts || []);
      setFlaggedLoginEvents(updated.flagged_login_events || []);
      setRevokeToast(`Remote session "${deviceName}" revoked & logged out.`);
      setTimeout(() => setRevokeToast(null), 4000);
    } catch {
      setRevokeToast(`Failed to revoke session "${deviceName}".`);
    } finally {
      setRevokingId(null);
    }
  };

  const handleLogout = () => {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem('sp_session_token');
      window.localStorage.removeItem('sp_session_id');
      window.localStorage.removeItem('sp_user_email');
    }
    setCurrentAuthSession(null);
    router.replace('/app/login');
  };

  const handleResetDemoSessions = async () => {
    try {
      await api.resetAuthDemo();
      if (typeof window !== 'undefined') {
        window.localStorage.removeItem('sp_session_token');
        window.localStorage.removeItem('sp_session_id');
        window.localStorage.removeItem('sp_user_email');
      }
      setAuthSessions([]);
      setUnreadAuthAlerts([]);
      setFlaggedLoginEvents([]);
      setCurrentAuthSession(null);
      router.replace('/app/login');
    } catch {
      // Ignore errors
    }
  };
  const balance = wallet?.user?.wallet_balance ?? 24850;
  const upiId = wallet?.user?.upi_id ?? 'arjun@oksentinel';
  const name = wallet?.user?.name ?? 'Arjun Kumar';
  const phone = wallet?.user?.phone ?? '+91 98765 43210';
  const trustScore = wallet?.user?.trust_score ?? 96;
  const warning = wallet?.multi_account_warning;

  return (
    <div className="flex-1 overflow-y-auto pb-24">
      {/* Header */}
      <header className="px-6 py-4 border-b border-slate-200 bg-white/80 backdrop-blur sticky top-0 z-10 flex items-center justify-between">
        <button onClick={() => router.back()} className="btn-ghost p-2" aria-label="Back">
          <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <h1 className="text-lg font-semibold text-slate-900">Profile</h1>
        <Settings className="h-6 w-6 text-slate-500" />
      </header>

      <div className="px-6 py-4 space-y-6">
        {/* User Profile Card */}
        <div className="card-lg p-6">
          <div className="flex items-center gap-4">
            <Avatar name={name} size="xl" />
            <div className="flex-1 min-w-0">
              <h2 className="text-xl font-bold text-slate-900 truncate">{name}</h2>
              <p className="text-xs font-medium text-slate-600 truncate">arjunkumar@gmail.com</p>
              <p className="text-xs text-slate-500">{phone}</p>
              <div className="flex items-center gap-2 mt-2 flex-wrap">
                <Badge variant="emerald" size="sm">
                  <CheckCircle2 className="h-3 w-3 mr-1" /> UPI Active
                </Badge>
                <Badge variant="emerald" size="sm">
                  {trustScore}% Trust Score
                </Badge>
              </div>
            </div>
          </div>
        </div>

        {/* Balance Card */}
        <div className="card-lg p-6 bg-obsidian text-white relative overflow-hidden">
          <div className="absolute top-4 right-4 opacity-10">
            <Shield className="h-16 w-16" />
          </div>
          <div className="relative z-10 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-slate-300 text-sm font-medium">SentinelPay Balance</span>
              <Badge variant="emerald" size="sm">
                <CheckCircle2 className="h-3 w-3 mr-1" /> UPI Active
              </Badge>
            </div>
            <div className="flex items-baseline gap-3">
              <span className="text-4xl font-bold tabular-nums">
                {isBalanceRevealed ? formatCurrency(balance) : '₹ ••••'}
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={toggleBalanceReveal}
                className="text-white hover:bg-white/10"
                aria-label={isBalanceRevealed ? 'Hide balance' : 'Show balance'}
              >
                {isBalanceRevealed ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </Button>
            </div>
            <div className="flex items-center gap-4 text-slate-300 text-sm">
              <span>{upiId}</span>
              <Badge variant="emerald" size="sm">{trustScore}% Trust Score</Badge>
            </div>
          </div>
        </div>

        {/* Multi-Account Check */}
        {warning?.triggered && (
          <div className="card-lg p-4 bg-amber-50 border-amber-100">
            <div className="flex items-start gap-3">
              <div className="p-2 bg-amber-100 rounded-xl">
                <AlertCircle className="h-5 w-5 text-amber" />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-amber-900">Multi-Account Check</h3>
                <p className="text-sm text-amber-800 mt-1">
                  {warning.accounts_count} accounts detected on device {warning.device_fp}
                </p>
              </div>
              <Badge variant="amber" size="sm">Review Required</Badge>
            </div>
          </div>
        )}

        {/* Linked Banks */}
        <section>
          <h2 className="text-lg font-semibold text-slate-900 mb-3">Linked Banks</h2>
          <div className="space-y-3">
            {linkedBanks.map((bank) => (
              <div key={bank.name} className="card p-4 flex items-center gap-4">
                <div className={cn('p-3 rounded-xl', bank.primary ? 'bg-blue-100 text-blue-600' : 'bg-slate-100 text-slate-600')}>
                  <bank.icon className="h-6 w-6" />
                </div>
                <div className="flex-1">
                  <p className="font-medium text-slate-900">{bank.name}</p>
                  <p className="text-sm text-slate-500 font-mono">{bank.masked}</p>
                </div>
                {bank.primary && <Badge variant="emerald" size="sm">Primary</Badge>}
                <ChevronRight className="h-5 w-5 text-slate-400" />
              </div>
            ))}
          </div>
        </section>

        {/* Trusted Device */}
        <section>
          <h2 className="text-lg font-semibold text-slate-900 mb-3">Trusted Device</h2>
          <div className="card p-4 flex items-center gap-4">
            <div className="p-3 bg-emerald-100 rounded-xl">
              <Smartphone className="h-6 w-6 text-emerald" />
            </div>
            <div className="flex-1">
              <p className="font-medium text-slate-900">Pixel 8 Pro (Current)</p>
              <p className="text-sm text-slate-500">FP-882A • Bengaluru</p>
            </div>
            <Badge variant="emerald" size="sm">
              <CheckCircle2 className="h-3 w-3 mr-1" /> Trusted
            </Badge>
          </div>
        </section>

        {/* Active Login Sessions (Cross-Device) */}
        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-lg font-semibold text-slate-900">Active Login Sessions</h2>
            <Badge variant="slate" size="sm">
              {authSessions.filter((s) => s.status !== 'REVOKED').length} active
            </Badge>
          </div>
          {revokeToast && (
            <div className="mb-3 rounded-2xl bg-emerald-soft border border-emerald-border px-4 py-3 text-xs font-medium text-emerald-900 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald shrink-0" />
              <span>{revokeToast}</span>
            </div>
          )}
          <div className="space-y-3">
            {authSessions.filter((s) => s.status !== 'REVOKED').length === 0 ? (
              <div className="card p-4 text-xs text-slate-500">
                No active login sessions recorded yet.
              </div>
            ) : (
              authSessions
                .filter((s) => s.status !== 'REVOKED')
                .map((sess) => (
                  <div
                    key={sess.session_id}
                    className={cn(
                      'card p-4 flex items-start justify-between gap-3',
                      sess.is_unofficial
                        ? 'bg-crimson-50 border-crimson-100'
                        : 'bg-white border-slate-200'
                    )}
                  >
                    <div className="flex items-start gap-3 flex-1 min-w-0">
                      <div
                        className={cn(
                          'p-2.5 rounded-xl shrink-0',
                          sess.is_unofficial
                            ? 'bg-crimson-100 text-crimson'
                            : 'bg-emerald-100 text-emerald'
                        )}
                      >
                        {sess.is_unofficial ? (
                          <Monitor className="h-5 w-5" />
                        ) : (
                          <Smartphone className="h-5 w-5" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0 space-y-0.5">
                        <p className="font-semibold text-sm text-slate-900 truncate">
                          {sess.device_name}
                        </p>
                        <p className="text-xs text-slate-600 truncate">
                          {sess.city} • {sess.device_id}
                        </p>
                        {sess.created_at && (
                          <p className="text-[11px] text-slate-400 truncate">
                            {new Date(sess.created_at).toLocaleString('en-IN')}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      {sess.is_primary ? (
                        <Badge variant="emerald" size="sm">
                          <CheckCircle2 className="h-3 w-3 mr-1" /> Trusted
                        </Badge>
                      ) : (
                        <>
                          <Badge variant="crimson" size="sm">Unofficial Mobile</Badge>
                          <Button
                            variant="crimson"
                            size="sm"
                            disabled={revokingId === sess.session_id}
                            className="shrink-0"
                            onClick={() => handleRevokeAuthSession(sess.session_id, sess.device_name)}
                          >
                            {revokingId === sess.session_id ? 'Revoking...' : 'Revoke'}
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                ))
            )}
          </div>
        </section>

        {/* Unknown Session */}
        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-lg font-semibold text-slate-900">Unrecognized Sessions</h2>
            {activeUnrecognized.length > 0 && (
              <Badge variant="crimson" size="sm">{activeUnrecognized.length} alert</Badge>
            )}
          </div>
          {revokeToast && (
            <div className="mb-3 rounded-2xl bg-emerald-soft border border-emerald-border px-4 py-3 text-xs font-medium text-emerald-900 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald shrink-0" />
              <span>{revokeToast}</span>
            </div>
          )}
          <div className="space-y-3">
            {activeUnrecognized.length === 0 ? (
              <div className="card p-4 text-sm text-slate-500">No unrecognized sessions detected.</div>
            ) : (
              activeUnrecognized.map((device) => (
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
                    <Badge variant="crimson" size="sm">Unrecognized</Badge>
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
              ))
            )}
          </div>
        </section>

        {/* UPI PIN & Security */}
        <section>
          <h2 className="text-lg font-semibold text-slate-900 mb-3">Security Settings</h2>
          <div className="space-y-3">
            <div className="card p-4 flex items-center gap-4">
              <div className="p-3 bg-indigo-100 rounded-xl">
                <Lock className="h-6 w-6 text-indigo-600" />
              </div>
              <div className="flex-1">
                <p className="font-medium text-slate-900">UPI PIN</p>
                <p className="text-sm text-slate-500">Change or reset your UPI PIN</p>
              </div>
              <Button variant="ghost" size="sm">Change</Button>
            </div>
            
            <div className="card p-4 flex items-center gap-4">
              <div className="p-3 bg-orange-100 rounded-xl shrink-0">
                <Eye className="h-6 w-6 text-orange-600" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-slate-900">Biometric Lock</p>
                <p className="text-sm text-slate-500">Use Face ID or Fingerprint to unlock app</p>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <Badge variant={biometricLock ? 'emerald' : 'slate'} size="sm">
                  {biometricLock ? 'Enabled' : 'Disabled'}
                </Badge>
                <ToggleSwitch
                  id="biometric-lock-profile"
                  checked={biometricLock}
                  onChange={(e) => setBiometricLock(e.target.checked)}
                  aria-label="Biometric Lock"
                />
              </div>
            </div>
            
            <div className="card p-4 flex items-center gap-4">
              <div className="p-3 bg-emerald-100 rounded-xl shrink-0">
                <ShieldIcon className="h-6 w-6 text-emerald-600" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-slate-900">High-Amount Demo (₹45,000)</p>
                <p className="text-sm text-slate-500">Switch balance between ₹100 and ₹45,000 for &gt;₹5,000 OTP flow</p>
              </div>
              <ToggleSwitch
                id="high-amount-demo-profile"
                checked={highAmountDemo}
                onChange={(e) => setHighAmountDemo(e.target.checked)}
                aria-label="High-Amount Demo (₹45,000)"
              />
            </div>

            <div className="card p-4 flex items-center gap-4">
              <div className="p-3 bg-emerald-100 rounded-xl">
                <ShieldIcon className="h-6 w-6 text-emerald-600" />
              </div>
              <div className="flex-1">
                <p className="font-medium text-slate-900">Transaction Limits</p>
                <p className="text-sm text-slate-500">Daily: ₹1,00,000 • Per Transaction: ₹25,000</p>
              </div>
              <Button variant="ghost" size="sm">Manage</Button>
            </div>
          </div>
        </section>

        {/* Session Actions: Logout & Reset Demo */}
        <section className="space-y-2.5 pt-1">
          <button
            type="button"
            onClick={handleLogout}
            className="w-full py-3 rounded-2xl bg-crimson-soft border border-crimson-border text-crimson font-semibold text-sm flex items-center justify-center gap-2 hover:bg-red-100/70 transition-colors"
          >
            <LogOut className="h-4 w-4" />
            Logout
          </button>
          <button
            type="button"
            onClick={handleResetDemoSessions}
            className="w-full py-2.5 rounded-2xl bg-white border border-slate-200 text-slate-500 font-medium text-xs flex items-center justify-center gap-1.5 hover:bg-slate-50 transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Demo Sessions
          </button>
        </section>
      </div>
    </div>
  );
}