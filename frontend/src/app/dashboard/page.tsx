'use client';

import { useState, useEffect, useMemo } from 'react';
import { DashboardLayout } from '@/components/dashboard/DashboardLayout';
import { KPICards } from '@/components/dashboard/KPICards';
import { LiveTransactionStream } from '@/components/dashboard/LiveTransactionStream';
import { ResilienceLab } from '@/components/dashboard/ResilienceLab';
import { api } from '@/lib/api';
import { useAppStore } from '@/lib/store';

export default function DashboardPage() {
  const {
    transactions,
    setTransactions,
    doubleChargesPrevented,
    resetDemoState,
  } = useAppStore();
  const [activeTab, setActiveTab] = useState<'dashboard' | 'live' | 'resilience'>('dashboard');
  const [loading, setLoading] = useState(true);
  const [backendKpis, setBackendKpis] = useState<{
    total_volume: number;
    fraud_blocked: number;
    double_charges_prevented: number;
    avg_ai_latency_ms: number;
  } | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setLoading(false), 300);

    const pollDashboard = async () => {
      try {
        const [overviewData, txData] = await Promise.all([
          api.getDashboardOverview(),
          api.getTransactions(),
        ]);
        if (overviewData?.kpis) setBackendKpis(overviewData.kpis);
        if (Array.isArray(txData?.transactions) && txData.transactions.length > 0) {
          setTransactions(txData.transactions);
        } else if (Array.isArray(overviewData?.transactions) && overviewData.transactions.length > 0) {
          setTransactions(overviewData.transactions);
        }
      } catch {
        // Offline fallback uses live Zustand store
      }
    };

    pollDashboard();
    const interval = setInterval(pollDashboard, 1500);
    return () => {
      clearTimeout(timer);
      clearInterval(interval);
    };
  }, [setTransactions]);

  const liveKpis = useMemo(() => {
    if (backendKpis && transactions.length === 0) return backendKpis;

    const totalVolume = transactions
      .filter((t) => t.status === 'PAID')
      .reduce((acc, t) => acc + Number(t.amount || 0), 0);
    const fraudBlocked = transactions
      .filter((t) => t.status === 'FAILED' || t.decision === 'DECLINE')
      .reduce((acc, t) => acc + Number(t.amount || 0), 0);
    const latencies = transactions.map((t) => t.latency_ms).filter((ms) => ms > 0);
    const avgLatency =
      latencies.length > 0
        ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length)
        : 38;

    return {
      total_volume: totalVolume,
      fraud_blocked: fraudBlocked,
      double_charges_prevented: doubleChargesPrevented,
      avg_ai_latency_ms: avgLatency,
    };
  }, [backendKpis, transactions, doubleChargesPrevented]);

  const handleTabChange = async (tab: string) => {
    if (tab === 'reset') {
      resetDemoState();
      setBackendKpis(null);
      try {
        await api.resetDemo();
        const data = await api.getDashboardOverview();
        if (data?.kpis) setBackendKpis(data.kpis);
        if (Array.isArray(data?.transactions)) setTransactions(data.transactions);
      } catch {
        // Local reset already applied
      }
      setActiveTab('dashboard');
    } else {
      setActiveTab(tab as 'dashboard' | 'live' | 'resilience');
    }
  };

  return (
    <DashboardLayout activeTab={activeTab} onTabChange={handleTabChange}>
      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          <KPICards kpis={liveKpis} loading={loading} />
          <LiveTransactionStream />
        </div>
      )}
      {activeTab === 'live' && <LiveTransactionStream />}
      {activeTab === 'resilience' && <ResilienceLab />}
    </DashboardLayout>
  );
}
