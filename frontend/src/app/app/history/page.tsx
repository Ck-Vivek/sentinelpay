'use client';

import { useState, useEffect } from 'react';
import { cn } from '@/lib/utils';
import { 
  Search, 
  Filter, 
  ArrowDownUp,
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  ChevronRight
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useAppStore } from '@/lib/store';
import { formatCurrency, formatUPI, getRiskColor, getRiskLabel, getStatusColor } from '@/lib/utils';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { ShimmerList } from '@/components/ui/Shimmer';
import { Card, CardContent } from '@/components/ui/Card';

const statusFilters = ['All', 'Paid', 'Received', 'Failed/Blocked'];

export default function HistoryPage() {
  const router = useRouter();
  const { transactions, setTransactions } = useAppStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Paid' | 'Received' | 'Failed/Blocked'>('All');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchTransactions = async () => {
      try {
        const response = await fetch('/api/backend/transactions');
        const data = await response.json();
        if (Array.isArray(data?.transactions) && data.transactions.length > 0) {
          setTransactions(data.transactions);
        }
      } catch {
        // Store already holds seeded/session transactions
      } finally {
        setIsLoading(false);
      }
    };

    fetchTransactions();
  }, [setTransactions]);

  const filteredTransactions = transactions.filter((tx) => {
    const st = (tx.status || '').toUpperCase();
    const dec = (tx.decision || '').toUpperCase();

    if (statusFilter === 'Paid') {
      if (st !== 'PAID' && st !== 'COMPLETED') return false;
    } else if (statusFilter === 'Received') {
      if (st !== 'RECEIVED') return false;
    } else if (statusFilter === 'Failed/Blocked') {
      const isFailedOrBlocked =
        st === 'FAILED' ||
        st === 'BLOCKED' ||
        st === 'HELD_FOR_REVIEW' ||
        dec === 'DECLINE' ||
        dec === 'CHALLENGE';
      if (!isFailedOrBlocked) return false;
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const match =
        tx.recipient_name.toLowerCase().includes(q) ||
        tx.recipient_upi.toLowerCase().includes(q) ||
        tx.category.toLowerCase().includes(q);
      if (!match) return false;
    }

    return true;
  });

  const getStatusBadge = (status: string, decision: string) => {
    if (status === 'RECEIVED') {
      return <Badge variant="emerald" size="sm"><ArrowDownUp className="h-3 w-3 mr-1" /> Received</Badge>;
    }
    if ((status === 'PAID' || status === 'COMPLETED') && decision === 'APPROVE') {
      return <Badge variant="emerald" size="sm"><CheckCircle2 className="h-3 w-3 mr-1" /> Paid</Badge>;
    }
    if (status === 'HELD_FOR_REVIEW' || decision === 'CHALLENGE') {
      return <Badge variant="amber" size="sm"><Clock className="h-3 w-3 mr-1" /> Challenged</Badge>;
    }
    if (status === 'FAILED' || status === 'BLOCKED' || decision === 'DECLINE') {
      return <Badge variant="crimson" size="sm"><XCircle className="h-3 w-3 mr-1" /> Blocked</Badge>;
    }
    return <Badge variant="slate" size="sm">{status}</Badge>;
  };

  const getRiskBadge = (score: number) => {
    const color = getRiskColor(score);
    return (
      <Badge variant={color} size="sm" className="font-mono tabular-nums">
        {score.toFixed(2)}
      </Badge>
    );
  };

  // Group filtered transactions by date
  const groupedTransactions = filteredTransactions.reduce((acc, tx) => {
    const date = new Date(tx.created_at).toLocaleDateString('en-IN', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
    if (!acc[date]) acc[date] = [];
    acc[date].push(tx);
    return acc;
  }, {} as Record<string, typeof transactions>);

  const sortedDates = Object.keys(groupedTransactions).sort((a, b) => 
    new Date(b).getTime() - new Date(a).getTime()
  );

  return (
    <div className="flex-1 overflow-y-auto pb-24">
      {/* Header */}
      <header className="px-6 py-4 border-b border-slate-200 bg-white/80 backdrop-blur sticky top-0 z-10 flex items-center justify-between">
        <button onClick={() => router.back()} className="btn-ghost p-2" aria-label="Back">
          <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <h1 className="text-lg font-semibold text-slate-900">Transaction History</h1>
        <Filter className="h-6 w-6 text-slate-500" />
      </header>

      <div className="px-6 py-4 space-y-4">
        {/* Search */}
        <Input
          label="Search transactions"
          placeholder="Search by name, UPI, category..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          icon={<Search className="h-5 w-5 text-slate-400" />}
        />

        {/* Status Filters */}
        <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
          {statusFilters.map((filter) => (
            <button
              key={filter}
              onClick={() => setStatusFilter(filter as any)}
              className={cn(
                'px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-all duration-200',
                statusFilter === filter
                  ? 'bg-obsidian text-white'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              )}
            >
              {filter}
            </button>
          ))}
        </div>

        {/* Transactions List */}
        {isLoading ? (
          <ShimmerList count={5} />
        ) : filteredTransactions.length === 0 ? (
          <div className="py-12 text-center">
            <div className="p-3 bg-slate-100 rounded-full w-fit mx-auto mb-4">
              <Clock className="h-8 w-8 text-slate-400" />
            </div>
            <h3 className="font-medium text-slate-900 mb-1">No transactions found</h3>
            <p className="text-sm text-slate-500">
              {searchQuery || statusFilter !== 'All' 
                ? 'Try adjusting your search or filters' 
                : 'Your transaction history will appear here'}
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {sortedDates.map((date) => (
              <div key={date} className="space-y-3">
                <h3 className="text-sm font-semibold text-slate-500 px-2">{date}</h3>
                <div className="space-y-2">
                  {groupedTransactions[date].map((tx) => {
                    const isExpanded = expandedId === tx.order_id;
                    const decisionLabel =
                      tx.decision === 'DECLINE'
                        ? 'Declined'
                        : tx.decision === 'CHALLENGE'
                          ? 'Challenged'
                          : 'Approved';
                    return (
                    <div 
                      key={tx.order_id} 
                      onClick={() => setExpandedId(isExpanded ? null : tx.order_id)}
                      className="card p-3.5 space-y-2 group cursor-pointer hover:border-slate-300 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                      <div className={cn(
                        'p-2.5 rounded-xl flex-shrink-0',
                        tx.decision === 'APPROVE' ? 'bg-emerald-100 text-emerald' :
                        tx.decision === 'CHALLENGE' ? 'bg-amber-100 text-amber' :
                        'bg-crimson-100 text-crimson'
                      )}>
                        {tx.decision === 'APPROVE' && <CheckCircle2 className="h-5 w-5" />}
                        {tx.decision === 'CHALLENGE' && <AlertTriangle className="h-5 w-5" />}
                        {tx.decision === 'DECLINE' && <XCircle className="h-5 w-5" />}
                      </div>
                      
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="font-semibold text-sm text-slate-900 flex-1 min-w-0 truncate">
                            {tx.recipient_name}
                          </h4>
                          <span
                            className={cn(
                              'text-sm font-mono tabular-nums font-semibold flex-shrink-0 whitespace-nowrap',
                              tx.status === 'RECEIVED' ? 'text-emerald' : 'text-slate-900'
                            )}
                          >
                            {tx.status === 'RECEIVED' ? '+' : '−'}{formatCurrency(Math.abs(tx.amount))}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0 text-xs text-slate-500">
                            <span className="truncate font-mono">{formatUPI(tx.recipient_upi)}</span>
                            <span className="text-slate-300 flex-shrink-0">•</span>
                            <span className="flex-shrink-0 whitespace-nowrap">
                              {new Date(tx.created_at).toLocaleTimeString('en-IN', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 flex-shrink-0">
                            {getStatusBadge(tx.status, tx.decision)}
                            <Badge variant={getRiskColor(tx.risk_score) as any} size="sm" className="font-mono tabular-nums">
                              {tx.risk_score.toFixed(2)}
                            </Badge>
                          </div>
                        </div>
                      </div>
                      </div>
                      {(isExpanded || tx.decision !== 'APPROVE') && tx.risk_reasons?.length > 0 && (
                        <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-2 text-[11px] text-slate-700">
                          <span className="font-semibold text-slate-900">{decisionLabel} Reason: </span>
                          {tx.risk_reasons.join(' • ')}
                        </div>
                      )}
                    </div>
                  );})}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}