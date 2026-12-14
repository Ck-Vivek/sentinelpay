'use client';

import { cn } from '@/lib/utils';
import { TrendingUp, DollarSign, Shield, Zap, Users, Clock } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import { Card } from '@/components/ui/Card';

interface KPICardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  trend?: { value: number; label: string };
  icon: React.ElementType;
  iconBg: string;
  iconColor: string;
  loading?: boolean;
}

export function KPICard({ 
  title, 
  value, 
  subtitle, 
  trend, 
  icon: Icon, 
  iconBg, 
  iconColor,
  loading = false 
}: KPICardProps) {
  return (
    <Card className="p-6">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-slate-500 mb-2">{title}</p>
          {loading ? (
            <div className="h-8 w-32 shimmer rounded" />
          ) : (
            <p className="text-3xl font-bold text-slate-900 tabular-nums">{value}</p>
          )}
          {subtitle && !loading && (
            <p className="text-sm text-slate-500 mt-1">{subtitle}</p>
          )}
        </div>
        <div className={cn('p-3 rounded-xl', iconBg)}>
          <Icon className={cn('h-6 w-6', iconColor)} aria-hidden="true" />
        </div>
      </div>
      
      {trend && !loading && (
        <div className="mt-4 pt-4 border-t border-slate-200 flex items-center gap-2">
          <span className={cn(
            'text-sm font-medium',
            trend.value >= 0 ? 'text-emerald-600' : 'text-crimson-600'
          )}>
            {trend.value >= 0 ? '↑' : '↓'} {Math.abs(trend.value)}%
          </span>
          <span className="text-sm text-slate-500">{trend.label}</span>
        </div>
      )}
    </Card>
  );
}

export function KPICards({ 
  kpis, 
  loading = false 
}: { 
  kpis: {
    total_volume: number;
    fraud_blocked: number;
    double_charges_prevented: number;
    avg_ai_latency_ms: number;
  } | null;
  loading?: boolean;
}) {
  if (loading || !kpis) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1,2,3,4].map(i => (
          <KPICard 
            key={i}
            title="Loading..."
            value="—"
            icon={DollarSign}
            iconBg="bg-slate-100"
            iconColor="text-slate-400"
            loading
          />
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      <KPICard
        title="Total Volume"
        value={formatCurrency(kpis.total_volume)}
        subtitle="Successful transactions"
        trend={{ value: 12.5, label: 'vs last month' }}
        icon={DollarSign}
        iconBg="bg-emerald-100"
        iconColor="text-emerald-600"
      />
      <KPICard
        title="Fraud Blocked"
        value={formatCurrency(kpis.fraud_blocked)}
        subtitle="Pre-settlement blocks"
        trend={{ value: -8.2, label: 'vs last month' }}
        icon={Shield}
        iconBg="bg-crimson-100"
        iconColor="text-crimson-600"
      />
      <KPICard
        title="Double Charges Prevented"
        value={kpis.double_charges_prevented.toLocaleString()}
        subtitle="Idempotency protected"
        trend={{ value: 0, label: 'zero tolerance' }}
        icon={Users}
        iconBg="bg-amber-100"
        iconColor="text-amber-600"
      />
      <KPICard
        title="Avg AI Latency"
        value={`${kpis.avg_ai_latency_ms}ms`}
        subtitle="Sub-100ms target"
        trend={{ value: -5.1, label: 'vs last month' }}
        icon={Zap}
        iconBg="bg-blue-100"
        iconColor="text-blue-600"
      />
    </div>
  );
}