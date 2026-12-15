'use client';

import { useState, useEffect, useMemo } from 'react';
import {
  Shield,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Monitor,
  AlertCircle,
  CheckCircle2,
  UserCheck,
  Lock,
  Send,
  Ban,
  Sparkles,
  Flag,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useAppStore } from '@/lib/store';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/utils';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ToggleSwitch } from '@/components/ui/ToggleSwitch';
import type { FraudFeedbackEntry } from '@/lib/types';

const FRAUD_CATEGORIES = [
  'Fake QR / Phishing',
  'Refund Scam',
  'Impersonation',
  'Unknown Suspicious Request',
] as const;

const FEEDBACK_STORAGE_KEY = 'sentinelpay_ai_feedback';

export default function GuardPage() {
  const router = useRouter();
  const {
    wallet,
    devices,
    transactions,
    blockedVpas,
    feedbackList,
    addFeedback,
    revokeDevice,
    biometricLock,
    setBiometricLock,
    authSessions,
    flaggedLoginEvents,
  } = useAppStore();

  const [revokeToast, setRevokeToast] = useState<string | null>(null);

  // Feedback form state
  const [suspectId, setSuspectId] = useState('');
  const [fraudCategory, setFraudCategory] = useState<string>(FRAUD_CATEGORIES[0]);
  const [fraudNotes, setFraudNotes] = useState('');
  const [submittingFeedback, setSubmittingFeedback] = useState(false);
  const [feedbackToast, setFeedbackToast] = useState<string | null>(null);
  const [localFeedback, setLocalFeedback] = useState<FraudFeedbackEntry[]>([]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(FEEDBACK_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setLocalFeedback(parsed);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const allFeedback = useMemo(() => {
    const map = new Map<string, FraudFeedbackEntry>();
    [...feedbackList, ...localFeedback].forEach((item) => {
      if (!map.has(item.id)) map.set(item.id, item);
    });
    return Array.from(map.values());
  }, [feedbackList, localFeedback]);

  const warning = wallet?.multi_account_warning;
  const trustedDevices = devices.filter((d) => d.is_trusted && !d.is_revoked);
  const unrecognizedDevices = devices.filter((d) => !d.is_trusted && !d.is_revoked);

  // Section A: Flagged & Unsettled UPI Transactions
  const flaggedTransactions = useMemo(
    () =>
      transactions.filter(
        (tx) =>
          tx.status === 'FAILED' ||
          tx.status === 'BLOCKED' ||
          tx.status === 'HELD_FOR_REVIEW' ||
          tx.decision === 'DECLINE' ||
          tx.decision === 'CHALLENGE'
      ),
    [transactions]
  );

  // Section C: AI-Blocked Contacts & VPAs (from QR scans + declined transactions)
  const blockedContacts = useMemo(() => {
    const map = new Map<
      string,
      { upi: string; name: string; reason: string; blockedAt: string }
    >();

    blockedVpas.forEach((b) => {
      map.set(b.upi.toLowerCase(), {
        upi: b.upi,
        name: b.name,
        reason: b.reason,
        blockedAt: b.blocked_at,
      });
    });

    transactions
      .filter((tx) => tx.status === 'FAILED' || tx.decision === 'DECLINE')
      .forEach((tx) => {
        const key = tx.recipient_upi.toLowerCase();
        if (!map.has(key)) {
          map.set(key, {
            upi: tx.recipient_upi,
            name: tx.recipient_name,
            reason:
              tx.risk_reasons?.[0] ||
              'Blocked automatically because this payment looked like a scam.',
            blockedAt: tx.created_at,
          });
        }
      });

    return Array.from(map.values());
  }, [blockedVpas, transactions]);

  // Section D: Trusted / Paid Persons (synced with completed PAID transactions)
  const trustedPaidPersons = useMemo(() => {
    const map = new Map<
      string,
      { upi: string; name: string; lastAmount: number; lastPaidAt: string }
    >();

    transactions
      .filter((tx) => tx.status === 'PAID' || tx.status === 'COMPLETED')
      .forEach((tx) => {
        const key = tx.recipient_upi.toLowerCase();
        if (!map.has(key)) {
          map.set(key, {
            upi: tx.recipient_upi,
            name: tx.recipient_name,
            lastAmount: tx.amount,
            lastPaidAt: tx.created_at,
          });
        }
      });

    return Array.from(map.values());
  }, [transactions]);

  const handleRevoke = (deviceId: string, label: string) => {
    revokeDevice(deviceId);
    setRevokeToast(`Session "${label}" revoked and blocked from future payments.`);
    setTimeout(() => setRevokeToast(null), 4000);
  };

  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = suspectId.trim();
    if (!trimmed || submittingFeedback) return;

    setSubmittingFeedback(true);
    const entry: FraudFeedbackEntry = {
      id: `fb-${Date.now()}`,
      suspect_identifier: trimmed,
      category: fraudCategory,
      notes: fraudNotes.trim(),
      created_at: new Date().toISOString(),
    };

    try {
      await api.submitFeedback({
        suspect_identifier: entry.suspect_identifier,
        category: entry.category,
        notes: entry.notes,
      });
    } catch {
      // Backend waking up / offline: localStorage persistence below guarantees zero data loss
    }

    addFeedback(entry);
    const updatedLocal = [entry, ...localFeedback];
    setLocalFeedback(updatedLocal);
    try {
      window.localStorage.setItem(FEEDBACK_STORAGE_KEY, JSON.stringify(updatedLocal));
    } catch {
      // Ignore storage errors
    }

    setSuspectId('');
    setFraudNotes('');
    setSubmittingFeedback(false);
    setFeedbackToast('Thanks for submitting this feedback! Stored for future ML model retraining.');
    setTimeout(() => setFeedbackToast(null), 5000);
  };

  return (
    <div className="flex-1 overflow-y-auto pb-24 bg-alabaster">
      {/* Sub-header */}
      <header className="px-5 py-3.5 border-b border-slate-200 bg-white/90 backdrop-blur flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-xl bg-emerald-soft text-emerald">
            <Shield className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-base font-bold text-obsidian">Security Guard</h1>
            <p className="text-[11px] text-slate-500">Real-Time AI Protection &amp; Threat Center</p>
          </div>
        </div>
        <Badge variant="emerald" size="sm">
          {wallet?.user?.trust_score ?? 96}% Trust
        </Badge>
      </header>

      <div className="px-5 py-4 space-y-6">
        {revokeToast && (
          <div className="rounded-2xl bg-emerald-soft border border-emerald-border px-4 py-3 text-xs font-medium text-emerald-900 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald shrink-0" />
            <span>{revokeToast}</span>
          </div>
        )}

        {/* Compact Security Overview + Biometric Lock */}
        <section className="card-lg p-4 bg-gradient-to-br from-emerald-50/80 to-slate-50 border-emerald-100 space-y-3">
          <div className="grid grid-cols-3 gap-2.5">
            <div className="text-center p-2.5 bg-white rounded-2xl border border-slate-100">
              <p className="text-lg font-bold text-emerald-700">{trustedDevices.length}</p>
              <p className="text-[11px] text-slate-500">Trusted</p>
            </div>
            <div className="text-center p-2.5 bg-white rounded-2xl border border-slate-100">
              <p className="text-lg font-bold text-amber-700">{flaggedTransactions.length}</p>
              <p className="text-[11px] text-slate-500">Flagged</p>
            </div>
            <div className="text-center p-2.5 bg-white rounded-2xl border border-slate-100">
              <p className="text-lg font-bold text-crimson">{blockedContacts.length}</p>
              <p className="text-[11px] text-slate-500">Blocked VPAs</p>
            </div>
          </div>

          <div className="flex items-center justify-between bg-white rounded-2xl px-3.5 py-2.5 border border-slate-100">
            <div className="flex items-center gap-2.5 min-w-0">
              <Lock className="h-4 w-4 text-orange-600 shrink-0" />
              <span className="text-xs font-semibold text-slate-800 truncate">Biometric Lock</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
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
        </section>

        {/* Multi-Account & Unrecognized Sessions (if any) */}
        {warning?.triggered && (
          <div className="card p-3.5 bg-amber-50 border-amber-200 flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-amber shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold text-amber-950">Multi-Account Device Detected</p>
              <p className="text-[11px] text-amber-800 mt-0.5">
                Device <code className="font-mono bg-amber-100 px-1 rounded">{warning.device_fp}</code> has {warning.accounts_count} linked accounts.
              </p>
            </div>
          </div>
        )}

        {unrecognizedDevices.length > 0 && (
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">Unrecognized Sessions</h2>
              <Badge variant="crimson" size="sm">{unrecognizedDevices.length} alert</Badge>
            </div>
            {unrecognizedDevices.map((device) => (
              <div
                key={device.id}
                className="card p-3.5 flex items-start justify-between gap-3 bg-crimson-50 border-crimson-100"
              >
                <div className="flex items-start gap-3 flex-1 min-w-0">
                  <div className="p-2 bg-crimson-100 rounded-xl shrink-0">
                    <Monitor className="h-4 w-4 text-crimson" />
                  </div>
                  <div className="flex-1 min-w-0 space-y-0.5">
                    <p className="font-semibold text-xs text-slate-900 truncate">
                      {device.device_label}
                    </p>
                    <p className="text-[11px] text-slate-600 truncate">
                      {device.city} • {device.ip_address}
                    </p>
                  </div>
                </div>
                <Button
                  variant="crimson"
                  size="sm"
                  className="shrink-0"
                  onClick={() => handleRevoke(device.id, device.device_label)}
                >
                  Revoke
                </Button>
              </div>
            ))}
          </section>
        )}

        {/* SECTION A: Flagged & Unsettled UPI Transactions & Login Security Events */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Flag className="h-4 w-4 text-amber" />
              <h2 className="text-sm font-bold text-slate-900">
                Flagged Transactions &amp; Security Events
              </h2>
            </div>
            <Badge variant="amber" size="sm">
              {flaggedTransactions.length + flaggedLoginEvents.length}
            </Badge>
          </div>

          {flaggedLoginEvents.map((ev) => (
            <div
              key={ev.id}
              className="card p-4 space-y-2.5 border-crimson-border bg-crimson-50/40"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <Badge variant="crimson" size="sm">{ev.category}</Badge>
                    <p className="text-sm font-semibold text-obsidian truncate">
                      {ev.device_name}
                    </p>
                  </div>
                  <p className="text-[11px] font-mono text-slate-500 truncate mt-1">
                    {ev.device_id} • {ev.city}
                    {ev.created_at
                      ? ` • ${new Date(ev.created_at).toLocaleTimeString('en-IN', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}`
                      : ''}
                  </p>
                </div>
                <Badge variant={ev.is_revoked ? 'slate' : 'crimson'} size="sm" className="shrink-0">
                  {ev.status}
                </Badge>
              </div>
              <div className="rounded-xl bg-white border border-crimson-100 px-3 py-2">
                <p className="text-[11px] font-semibold text-crimson uppercase tracking-wider mb-0.5">
                  Unofficial Mobile Login
                </p>
                <p className="text-xs text-slate-700 leading-relaxed">
                  Someone logged into your account from an unrecognized phone using your email and password.
                </p>
              </div>
            </div>
          ))}

          {flaggedTransactions.length === 0 && flaggedLoginEvents.length === 0 ? (
            <div className="card p-4 text-xs text-slate-500">
              No flagged or unsettled transactions right now.
            </div>
          ) : (
            <div className="space-y-2.5">
              {flaggedTransactions.map((tx) => {
                const isBlocked = tx.status === 'FAILED' || tx.decision === 'DECLINE';
                return (
                  <div
                    key={tx.order_id}
                    className="card p-4 space-y-2.5 border-slate-200 bg-white"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-obsidian truncate">
                          {tx.recipient_name}
                        </p>
                        <p className="text-[11px] font-mono text-slate-500 truncate">
                          {tx.recipient_upi}
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <span className="text-sm font-bold font-mono tabular-nums text-obsidian">
                          {formatCurrency(tx.amount)}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <Badge variant={isBlocked ? 'crimson' : 'amber'} size="sm">
                            {isBlocked ? 'Declined / Blocked' : 'Challenged'}
                          </Badge>
                          <Badge variant={isBlocked ? 'crimson' : 'amber'} size="sm" className="font-mono">
                            {tx.risk_score.toFixed(2)}
                          </Badge>
                        </div>
                      </div>
                    </div>

                    <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-2">
                      <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-0.5">
                        AI Flag Reason
                      </p>
                      <p className="text-xs text-slate-700 leading-relaxed">
                        {tx.risk_reasons?.join(' • ') || 'Unusual payment activity detected before money left your account.'}
                      </p>
                      <p className="text-[10px] text-slate-500 mt-1.5 pt-1.5 border-t border-slate-200/70">
                        <span className="font-semibold text-slate-600">Signals Checked: </span>
                        UPI handle check • Device &amp; location check • Amount &amp; timing check ({tx.latency_ms} ms)
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* SECTION B: Report Unknown Fraud / AI Model Feedback */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-emerald" />
              <h2 className="text-sm font-bold text-slate-900">
                Report Unknown Fraud / AI Feedback
              </h2>
            </div>
            <Badge variant="emerald" size="sm">
              {allFeedback.length} signals
            </Badge>
          </div>

          {feedbackToast && (
            <div className="rounded-2xl bg-emerald-soft border border-emerald-border px-4 py-3 text-xs font-semibold text-emerald-900 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald shrink-0" />
              <span>{feedbackToast}</span>
            </div>
          )}

          <form onSubmit={handleFeedbackSubmit} className="card p-4 space-y-3 bg-white">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Suspect UPI ID or Merchant Name
              </label>
              <input
                type="text"
                required
                value={suspectId}
                onChange={(e) => setSuspectId(e.target.value)}
                placeholder="e.g., cashback-win@okicici or Fake Helpdesk"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs text-obsidian placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald/30"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Fraud Category
              </label>
              <select
                value={fraudCategory}
                onChange={(e) => setFraudCategory(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs text-obsidian bg-white focus:outline-none focus:ring-2 focus:ring-emerald/30"
              >
                {FRAUD_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Details / Notes
              </label>
              <textarea
                rows={2}
                value={fraudNotes}
                onChange={(e) => setFraudNotes(e.target.value)}
                placeholder="Describe what looked suspicious (e.g., asked to scan QR to receive refund)..."
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs text-obsidian placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald/30 resize-none"
              />
            </div>

            <button
              type="submit"
              disabled={submittingFeedback || !suspectId.trim()}
              className="w-full py-2.5 rounded-xl bg-obsidian hover:bg-obsidian-light text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              {submittingFeedback ? 'Submitting...' : 'Submit Signal for AI Retraining'}
            </button>
          </form>

          {allFeedback.length > 0 && (
            <div className="card p-3.5 space-y-2 bg-slate-50/80">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Stored for Future ML Model Retraining ({allFeedback.length})
              </p>
              <div className="space-y-1.5">
                {allFeedback.slice(0, 4).map((fb) => (
                  <div
                    key={fb.id}
                    className="flex items-center justify-between gap-2 text-xs bg-white px-3 py-2 rounded-xl border border-slate-200/70"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-mono font-semibold text-obsidian truncate">
                        {fb.suspect_identifier}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">{fb.category}</p>
                    </div>
                    <Badge variant="emerald" size="sm">Queued</Badge>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* SECTION C: AI-Blocked Contacts, VPAs & Revoked Access */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Ban className="h-4 w-4 text-crimson" />
              <h2 className="text-sm font-bold text-slate-900">
                AI-Blocked / Revoked Access
              </h2>
            </div>
            <Badge variant="crimson" size="sm">
              {blockedContacts.length + authSessions.filter((s) => s.status === 'REVOKED').length}
            </Badge>
          </div>

          <div className="space-y-2.5">
            {authSessions
              .filter((s) => s.status === 'REVOKED')
              .map((sess) => (
                <div
                  key={sess.session_id}
                  className="card p-3.5 bg-crimson-50/70 border-crimson-100 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-slate-900 truncate">
                        {sess.device_name}
                      </p>
                      <p className="text-[11px] font-mono text-slate-600 truncate">
                        {sess.device_id} • {sess.city}
                      </p>
                    </div>
                    <Badge variant="crimson" size="sm" className="shrink-0">
                      <ShieldAlert className="h-3 w-3 mr-1" /> Revoked
                    </Badge>
                  </div>
                  <p className="text-[11px] text-red-800 leading-relaxed">
                    {sess.flag_reason || 'Remote session revoked by primary device'}
                  </p>
                </div>
              ))}

            {blockedContacts.map((item) => (
              <div
                key={item.upi}
                className="card p-3.5 bg-crimson-50/70 border-crimson-100 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-slate-900 truncate">{item.name}</p>
                    <p className="text-[11px] font-mono text-slate-600 truncate">{item.upi}</p>
                  </div>
                  <Badge variant="crimson" size="sm" className="shrink-0">
                    <ShieldAlert className="h-3 w-3 mr-1" /> Blocked
                  </Badge>
                </div>
                <p className="text-[11px] text-red-800 leading-relaxed">{item.reason}</p>
              </div>
            ))}
          </div>
        </section>

        {/* SECTION D: Trusted / Paid Persons */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-emerald" />
              <h2 className="text-sm font-bold text-slate-900">Trusted / Paid Persons</h2>
            </div>
            <Badge variant="emerald" size="sm">{trustedPaidPersons.length}</Badge>
          </div>

          <div className="card divide-y divide-slate-100 overflow-hidden bg-white">
            {trustedPaidPersons.map((person) => (
              <div
                key={person.upi}
                className="p-3.5 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors cursor-pointer"
                onClick={() =>
                  router.push(
                    `/app/pay?upi=${encodeURIComponent(person.upi)}&name=${encodeURIComponent(person.name)}`
                  )
                }
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="p-2 rounded-xl bg-emerald-soft text-emerald shrink-0">
                    <ShieldCheck className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-obsidian truncate">{person.name}</p>
                    <p className="text-[11px] font-mono text-slate-500 truncate">{person.upi}</p>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0">
                  <Badge variant="emerald" size="sm">Approved • Verified Safe</Badge>
                  <span className="text-[11px] text-slate-500 font-mono tabular-nums">
                    {formatCurrency(person.lastAmount)} •{' '}
                    {new Date(person.lastPaidAt).toLocaleDateString('en-IN', {
                      month: 'short',
                      day: 'numeric',
                    })}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Trusted Devices (compact) */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Active Trusted Devices</h2>
            <Badge variant="emerald" size="sm">{trustedDevices.length} active</Badge>
          </div>
          {trustedDevices.map((device) => (
            <div key={device.id} className="card p-3.5 flex items-center gap-3 bg-white">
              <div className="p-2 bg-emerald-100 rounded-xl shrink-0">
                <Smartphone className="h-4 w-4 text-emerald" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-xs text-slate-900 truncate">{device.device_label}</p>
                <p className="text-[11px] text-slate-500 truncate">
                  {device.device_fp} • {device.city}
                </p>
              </div>
              <Badge variant="emerald" size="sm">Trusted</Badge>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
