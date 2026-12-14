'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  Coffee,
  ShoppingBag,
  Train,
  Smartphone,
  ShieldAlert,
} from 'lucide-react';
import { useAppStore } from '@/lib/store';
import { api } from '@/lib/api';
import { cn, formatCurrency } from '@/lib/utils';
import { Badge } from '@/components/ui/Badge';
import { ShimmerList } from '@/components/ui/Shimmer';
import type { Transaction } from '@/lib/types';

const statusFilters = ['All', 'Paid', 'Received', 'Failed/Blocked'] as const;

function getDateBucket(iso: string): 'Today' | 'Yesterday' | 'Dec 10' {
  const d = new Date(iso);
  const now = new Date();
  const isSameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  if (isSameDay) return 'Today';

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    d.getFullYear() === yesterday.getFullYear() &&
    d.getMonth() === yesterday.getMonth() &&
    d.getDate() === yesterday.getDate();
  if (isYesterday) return 'Yesterday';

  return 'Dec 10';
}

function formatTimeOnly(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return '09:42 AM';
  }
}

function MerchantAvatar({ name }: { name: string }) {
  const lower = name.toLowerCase();
  if (lower.includes('nandini') || lower.includes('tea')) {
    return (
      <div className="h-11 w-11 rounded-2xl bg-amber-soft text-amber-800 flex items-center justify-center flex-shrink-0">
        <Coffee className="h-5 w-5" />
      </div>
    );
  }
  if (lower.includes('croma')) {
    return (
      <div className="h-11 w-11 rounded-2xl bg-obsidian text-white flex items-center justify-center flex-shrink-0 text-xs font-bold">
        croma
      </div>
    );
  }
  if (lower.includes('apex')) {
    return (
      <div className="h-11 w-11 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center flex-shrink-0">
        <ShoppingBag className="h-5 w-5" />
      </div>
    );
  }
  if (lower.includes('metro')) {
    return (
      <div className="h-11 w-11 rounded-2xl bg-slate-100 text-slate-700 flex items-center justify-center flex-shrink-0">
        <Train className="h-5 w-5" />
      </div>
    );
  }
  return (
    <div className="h-11 w-11 rounded-2xl bg-emerald-soft text-emerald flex items-center justify-center flex-shrink-0">
      <Smartphone className="h-5 w-5" />
    </div>
  );
}

export function HistoryScreen({ onBack }: { onBack: () => void }) {
  const { transactions, setTransactions } = useAppStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] =
    useState<(typeof statusFilters)[number]>('All');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setIsLoading(false), 300);
    // Sync with backend if available, without wiping local state on failure
    api
      .getTransactions()
      .then((data) => {
        if (Array.isArray(data?.transactions) && data.transactions.length > 0) {
          setTransactions(data.transactions);
        }
      })
      .catch(() => {
        // Keep store seed & live transactions
      });
    return () => clearTimeout(timer);
  }, [setTransactions]);

  const filtered = useMemo(() => {
    return transactions.filter((tx) => {
      if (statusFilter === 'Paid' && tx.status !== 'PAID') return false;
      if (statusFilter === 'Received') return false;
      if (
        statusFilter === 'Failed/Blocked' &&
        tx.status !== 'FAILED' &&
        tx.status !== 'HELD_FOR_REVIEW'
      ) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          tx.recipient_name.toLowerCase().includes(q) ||
          tx.recipient_upi.toLowerCase().includes(q) ||
          tx.city.toLowerCase().includes(q) ||
          tx.category.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [transactions, statusFilter, searchQuery]);

  const grouped = useMemo(() => {
    const groups: Record<'Today' | 'Yesterday' | 'Dec 10', Transaction[]> = {
      Today: [],
      Yesterday: [],
      'Dec 10': [],
    };
    for (const tx of filtered) {
      groups[getDateBucket(tx.created_at)].push(tx);
    }
    return groups;
  }, [filtered]);

  const renderStatusPill = (tx: Transaction) => {
    if (tx.status === 'PAID') {
      return <Badge variant="emerald" size="sm">Approved</Badge>;
    }
    if (tx.status === 'HELD_FOR_REVIEW' || tx.decision === 'CHALLENGE') {
      return <Badge variant="amber" size="sm">Challenged</Badge>;
    }
    return <Badge variant="crimson" size="sm">Blocked</Badge>;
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
        <h1 className="text-base font-bold text-obsidian">Transaction History</h1>
      </header>

      <div className="px-5 py-4 space-y-4">
        {/* Search */}
        <div className="relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search transactions, contacts..."
            className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-sm text-obsidian placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-obsidian/15"
          />
        </div>

        {/* Filter Pills */}
        <div className="flex gap-2 overflow-x-auto pb-1">
          {statusFilters.map((filter) => (
            <button
              key={filter}
              type="button"
              onClick={() => setStatusFilter(filter)}
              className={cn(
                'px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors',
                statusFilter === filter
                  ? 'bg-obsidian text-white'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              )}
            >
              {filter}
            </button>
          ))}
        </div>

        {/* Grouped List */}
        {isLoading ? (
          <ShimmerList count={4} />
        ) : filtered.length === 0 ? (
          <div className="py-12 text-center bg-white border border-slate-200 rounded-3xl p-6">
            <Clock className="h-8 w-8 text-slate-400 mx-auto mb-2" />
            <p className="text-sm font-semibold text-obsidian">No transactions found</p>
            <p className="text-xs text-slate-500 mt-1">
              Try adjusting your search or filter pills
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {(['Today', 'Yesterday', 'Dec 10'] as const).map((bucket) => {
              const items = grouped[bucket];
              if (items.length === 0) return null;
              return (
                <section key={bucket} className="space-y-2">
                  <h2 className="text-xs font-semibold text-slate-500 px-1">{bucket}</h2>
                  <div className="bg-white border border-slate-200 rounded-3xl shadow-card divide-y divide-slate-100 overflow-hidden">
                    {items.map((tx) => (
                      <div
                        key={tx.order_id}
                        className="px-4 py-3.5 flex items-center gap-3.5"
                      >
                        <MerchantAvatar name={tx.recipient_name} />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-obsidian truncate">
                            {tx.recipient_name}
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {tx.city} • {formatTimeOnly(tx.created_at)}
                          </p>
                        </div>
                        <div className="text-right space-y-1 flex-shrink-0">
                          <p className="text-sm font-bold text-obsidian tabular-nums">
                            {formatCurrency(tx.amount)}
                          </p>
                          {renderStatusPill(tx)}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
