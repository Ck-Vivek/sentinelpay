'use client';

import { useState, useEffect } from 'react';
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  MapPin,
  Search,
  RefreshCw,
  X,
  Shield,
  Smartphone,
  Clock,
} from 'lucide-react';
import { cn, formatCurrency, getRiskColor } from '@/lib/utils';
import { api } from '@/lib/api';
import { useAppStore } from '@/lib/store';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader, CardContent } from '@/components/ui/Card';
import { ShimmerList } from '@/components/ui/Shimmer';
import type { Transaction, AnalystReview } from '@/lib/types';

export function LiveTransactionStream() {
  const { transactions, setTransactions, setTransactionReview } = useAppStore();
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Paid' | 'Challenged' | 'Blocked'>('All');
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [revokingDevice, setRevokingDevice] = useState(false);
  const [revokedFpMessage, setRevokedFpMessage] = useState<string | null>(null);

  const fetchTransactions = async () => {
    try {
      const data = await api.getDashboardOverview();
      if (Array.isArray(data?.transactions) && data.transactions.length > 0) {
        setTransactions(data.transactions);
      }
    } catch {
      // Store already has seeded & live transactions
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => setLoading(false), 300);
    fetchTransactions();
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredTransactions = transactions.filter((tx) => {
    if (statusFilter !== 'All') {
      const statusMap: Record<string, string> = {
        Paid: 'PAID',
        Challenged: 'HELD_FOR_REVIEW',
        Blocked: 'FAILED',
      };
      if (tx.status !== statusMap[statusFilter]) return false;
    }
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      if (
        !tx.recipient_name.toLowerCase().includes(q) &&
        !tx.recipient_upi.toLowerCase().includes(q) &&
        !tx.city.toLowerCase().includes(q)
      ) {
        return false;
      }
    }
    return true;
  });

  const handleReview = async (verdict: 'CONFIRM_FRAUD' | 'MARK_SAFE') => {
    if (!selectedTx) return;
    const paymentId = selectedTx.payment_id || `pay-${selectedTx.order_id}`;
    setSubmittingReview(true);

    const localReview: AnalystReview = {
      review_id: `rev-${Date.now()}`,
      payment_id: paymentId,
      verdict,
      reviewer_name: 'Arjun Risk Lead',
      reviewed_at: new Date().toISOString(),
    };

    try {
      const saved = await api.createAnalystReview({
        payment_id: paymentId,
        verdict,
        reviewer_name: 'Arjun Risk Lead',
      });
      const normalized: AnalystReview = { ...saved, verdict };
      setTransactionReview(paymentId, normalized);
      setSelectedTx((prev) => (prev ? { ...prev, review: normalized } : null));
    } catch {
      setTransactionReview(paymentId, localReview);
      setSelectedTx((prev) => (prev ? { ...prev, review: localReview } : null));
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleRevokeDevice = async (deviceFp: string) => {
    setRevokingDevice(true);
    setRevokedFpMessage(null);
    try {
      await api.revokeDeviceByFp(deviceFp);
      setRevokedFpMessage(`Device ${deviceFp} revoked. Future payments from this session will be blocked.`);
    } catch {
      setRevokedFpMessage(`Failed to revoke ${deviceFp}.`);
    } finally {
      setRevokingDevice(false);
    }
  };

  return (
    <>
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Live Pre-Settlement Transaction Stream
            </h2>
            <p className="text-xs text-slate-500">
              Click any row to open the Explainable Case Review drawer
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search merchant, UPI, city..."
                className="pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-obsidian/15"
              />
            </div>
            <Button variant="secondary" size="sm" onClick={fetchTransactions}>
              <RefreshCw className="h-3.5 w-3.5" />
              Sync
            </Button>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {/* Filters */}
          <div className="px-6 py-3 border-b border-slate-100 flex gap-2">
            {(['All', 'Paid', 'Challenged', 'Blocked'] as const).map((filter) => (
              <button
                key={filter}
                type="button"
                onClick={() => setStatusFilter(filter)}
                className={cn(
                  'px-3 py-1 rounded-full text-xs font-semibold transition-colors',
                  statusFilter === filter
                    ? 'bg-obsidian text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                )}
              >
                {filter}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="p-6">
              <ShimmerList count={4} />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500 bg-slate-50">
                    <th className="py-3 px-6">Merchant / UPI</th>
                    <th className="py-3 px-4">Amount</th>
                    <th className="py-3 px-4">Location &amp; Device</th>
                    <th className="py-3 px-4">AI Risk Score</th>
                    <th className="py-3 px-4">Decision</th>
                    <th className="py-3 px-4">Latency</th>
                    <th className="py-3 px-6 text-right">Review</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredTransactions.map((tx) => {
                    const riskVariant = getRiskColor(tx.risk_score);
                    return (
                      <tr
                        key={tx.order_id}
                        onClick={() => setSelectedTx(tx)}
                        className="hover:bg-slate-50 cursor-pointer transition-colors"
                      >
                        <td className="py-3.5 px-6">
                          <p className="font-semibold text-obsidian">{tx.recipient_name}</p>
                          <p className="text-xs font-mono text-slate-500">{tx.recipient_upi}</p>
                        </td>
                        <td className="py-3.5 px-4 font-bold tabular-nums text-obsidian">
                          {formatCurrency(tx.amount)}
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="text-xs font-medium text-slate-700 flex items-center gap-1">
                            <MapPin className="h-3 w-3 text-slate-400" />
                            {tx.city}
                          </p>
                          <p className="text-[11px] font-mono text-slate-400">{tx.device_fp}</p>
                        </td>
                        <td className="py-3.5 px-4">
                          <Badge variant={riskVariant} size="sm" className="font-mono tabular-nums">
                            {tx.risk_score.toFixed(2)}
                          </Badge>
                        </td>
                        <td className="py-3.5 px-4">
                          {tx.status === 'PAID' ? (
                            <Badge variant="emerald" size="sm">
                              <CheckCircle2 className="h-3 w-3 mr-1" /> Approved
                            </Badge>
                          ) : tx.status === 'HELD_FOR_REVIEW' ? (
                            <Badge variant="amber" size="sm">
                              <AlertTriangle className="h-3 w-3 mr-1" /> Challenged
                            </Badge>
                          ) : (
                            <Badge variant="crimson" size="sm">
                              <XCircle className="h-3 w-3 mr-1" /> Blocked
                            </Badge>
                          )}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs text-slate-600">
                          {tx.latency_ms}ms
                        </td>
                        <td className="py-3.5 px-6 text-right">
                          {tx.review ? (
                            <Badge
                              variant={tx.review.verdict === 'CONFIRM_FRAUD' ? 'crimson' : 'emerald'}
                              size="sm"
                            >
                              {tx.review.verdict === 'CONFIRM_FRAUD' ? 'Fraud Confirmed' : 'Marked Safe'}
                            </Badge>
                          ) : (
                            <span className="text-xs font-semibold text-obsidian hover:underline">
                              Inspect →
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Slide-over Explainable Case Review Drawer */}
      {selectedTx && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex justify-end">
          <div className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Shield className="h-5 w-5 text-obsidian" />
                <h3 className="text-base font-bold text-obsidian">Explainable Case Review</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTx(null)}
                className="p-2 rounded-full hover:bg-slate-100 text-slate-500"
                aria-label="Close drawer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500">Transaction Amount</span>
                  <Badge variant={getRiskColor(selectedTx.risk_score)} size="sm" className="font-mono">
                    Risk {selectedTx.risk_score.toFixed(2)}
                  </Badge>
                </div>
                <p className="text-2xl font-extrabold text-obsidian tabular-nums">
                  {formatCurrency(selectedTx.amount)}
                </p>
                <p className="text-xs text-slate-600">
                  {selectedTx.recipient_name} ({selectedTx.recipient_upi})
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-2xl border border-slate-200">
                  <p className="text-slate-400 flex items-center gap-1">
                    <Smartphone className="h-3.5 w-3.5" /> Device Fingerprint
                  </p>
                  <div className="flex items-center justify-between gap-2 mt-1">
                    <p className="font-mono font-semibold text-obsidian truncate">
                      {selectedTx.device_fp}
                    </p>
                    <button
                      type="button"
                      disabled={revokingDevice}
                      onClick={() => handleRevokeDevice(selectedTx.device_fp)}
                      className="px-2 py-0.5 rounded-lg bg-crimson-soft text-crimson border border-crimson-border text-[11px] font-semibold hover:bg-crimson hover:text-white transition-colors flex-shrink-0"
                    >
                      {revokingDevice ? 'Revoking...' : 'Revoke'}
                    </button>
                  </div>
                </div>
                <div className="p-3 rounded-2xl border border-slate-200">
                  <p className="text-slate-400 flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" /> City &amp; IP
                  </p>
                  <p className="font-semibold text-obsidian mt-1">
                    {selectedTx.city} ({selectedTx.ip_address})
                  </p>
                </div>
                <div className="p-3 rounded-2xl border border-slate-200">
                  <p className="text-slate-400 flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" /> AI Latency
                  </p>
                  <p className="font-mono font-semibold text-obsidian mt-1">
                    {selectedTx.latency_ms}ms
                  </p>
                </div>
                <div className="p-3 rounded-2xl border border-slate-200">
                  <p className="text-slate-400">Order Status</p>
                  <p className="font-semibold text-obsidian mt-1">{selectedTx.status}</p>
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  AI Risk Signals &amp; Explanation
                </h4>
                <ul className="space-y-2">
                  {(selectedTx.risk_reasons || []).map((reason, idx) => (
                    <li
                      key={idx}
                      className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-700"
                    >
                      {reason}
                    </li>
                  ))}
                </ul>
              </div>

              {revokedFpMessage && (
                <div className="p-3.5 rounded-2xl bg-crimson-soft border border-crimson-border text-xs text-red-900 font-medium">
                  {revokedFpMessage}
                </div>
              )}

              {selectedTx.review && (
                <div className="p-4 rounded-2xl bg-emerald-soft border border-emerald-border text-xs text-emerald-900">
                  Reviewed as <strong>{selectedTx.review.verdict}</strong> by{' '}
                  {selectedTx.review.reviewer_name}.
                </div>
              )}
            </div>

            <div className="p-6 border-t border-slate-200 grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={submittingReview}
                onClick={() => handleReview('CONFIRM_FRAUD')}
                className="py-3 rounded-2xl bg-crimson hover:bg-red-600 text-white text-sm font-semibold transition-colors"
              >
                Confirm Fraud
              </button>
              <button
                type="button"
                disabled={submittingReview}
                onClick={() => handleReview('MARK_SAFE')}
                className="py-3 rounded-2xl bg-emerald hover:bg-emerald/90 text-white text-sm font-semibold transition-colors"
              >
                Mark Safe
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
