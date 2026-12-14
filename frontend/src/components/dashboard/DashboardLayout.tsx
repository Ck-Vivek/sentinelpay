'use client';

import { cn } from '@/lib/utils';
import { 
  LayoutDashboard, 
  Activity, 
  FlaskConical, 
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  X,
  CheckCircle2,
  AlertTriangle,
  Shield,
  TrendingUp,
  DollarSign,
  Zap,
  Clock,
  Users,
  Search,
  Filter,
  MoreHorizontal,
  Eye,
  EyeOff,
  Download,
  RefreshCw,
} from 'lucide-react';
import { useState, useEffect } from 'react';
import { formatCurrency, getRiskColor, getRiskLabel, getStatusColor } from '@/lib/utils';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Card, CardHeader, CardContent } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Shimmer, ShimmerList } from '@/components/ui/Shimmer';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { ProgressBar } from '@/components/ui/ProgressBar';

const sidebarItems = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'live', label: 'Live Monitor', icon: Activity },
  { id: 'resilience', label: 'Resilience Lab', icon: FlaskConical },
  { id: 'reset', label: 'Reset Demo State', icon: RotateCcw, danger: true },
];

interface DashboardLayoutProps {
  children: React.ReactNode;
  activeTab: string;
  onTabChange: (tab: string) => void;
}

export function DashboardLayout({ children, activeTab, onTabChange }: DashboardLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  
  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Sidebar */}
      <aside className={cn(
        'fixed lg:relative inset-y-0 left-0 z-40 bg-obsidian text-white transition-all duration-300',
        sidebarOpen ? 'w-64' : 'w-20'
      )}>
        <div className="flex flex-col h-full">
          {/* Logo */}
          <div className={cn('p-4 border-b border-slate-800', !sidebarOpen && 'justify-center')}>
            <div className="flex items-center gap-3">
              <div className="p-2 bg-emerald rounded-xl">
                <Shield className="h-6 w-6" />
              </div>
              {sidebarOpen && (
                <div>
                  <h1 className="text-lg font-bold">SentinelPay</h1>
                  <p className="text-xs text-slate-400">Analyst Command Center</p>
                </div>
              )}
            </div>
          </div>
          
          {/* Navigation */}
          <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
            {sidebarItems.map((item) => (
              <button
                key={item.id}
                onClick={() => onTabChange(item.id)}
                className={cn(
                  'w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-200',
                  'text-slate-300 hover:text-white hover:bg-slate-800',
                  activeTab === item.id && 'bg-slate-800 text-white',
                  item.danger && 'text-amber-300 hover:text-amber-200 hover:bg-amber-900/20',
                  !sidebarOpen && 'justify-center px-2'
                )}
              >
                <item.icon className="h-5 w-5 flex-shrink-0" aria-hidden="true" />
                {sidebarOpen && <span className="font-medium">{item.label}</span>}
              </button>
            ))}
          </nav>
          
          {/* Footer */}
          <div className="p-4 border-t border-slate-800">
            <div className={cn('flex items-center gap-3 text-xs text-slate-400', !sidebarOpen && 'justify-center')}>
              <div className="p-1.5 bg-slate-800 rounded">
                <Clock className="h-3 w-3" />
              </div>
              {sidebarOpen && (
                <div>
                  <p>v2.0.0 · Demo Mode</p>
                  <p className="font-mono" id="dashboard-time"></p>
                </div>
              )}
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="bg-white border-b border-slate-200 px-6 py-4 sticky top-0 z-30">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button
                onClick={() => setSidebarOpen(!sidebarOpen)}
                className="lg:hidden btn-ghost p-2"
                aria-label="Toggle sidebar"
              >
                <ChevronLeft className="h-6 w-6" />
              </button>
              <h1 className="text-xl font-bold text-slate-900 hidden sm:block">
                {sidebarItems.find(i => i.id === activeTab)?.label || 'Dashboard'}
              </h1>
            </div>
            <div className="flex items-center gap-3">
              <a
                href="/app"
                className="px-3 py-1.5 rounded-xl bg-obsidian text-white text-xs font-semibold hover:bg-obsidian-light transition-colors"
              >
                Open Mobile PWA
              </a>
              <div className="hidden md:flex items-center gap-2 px-3 py-1.5 bg-emerald-50 rounded-xl text-emerald-700 text-sm font-medium">
                <Zap className="h-4 w-4" />
                <span id="live-indicator">LIVE</span>
              </div>
              <button className="btn-ghost p-2" aria-label="Notifications">
                <Activity className="h-5 w-5" />
              </button>
              <div className="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center">
                <span className="text-sm font-medium text-slate-600">AL</span>
              </div>
            </div>
          </div>
        </header>

        {/* Content */}
        <div className="flex-1 p-6 overflow-auto">
          {children}
        </div>
      </main>
    </div>
  );
}