'use client';

import { useEffect, useState } from 'react';
import { cn, formatCurrency, maskAmount } from '@/lib/utils';
import {
  Bell,
  Eye,
  EyeOff,
  MapPin,
  CheckCircle2,
  Zap,
  CreditCard,
  Smartphone,
  Tv,
  Flame,
  Truck,
  Droplets,
  LandPlot,
  Bike,
  Plane,
  Bus,
  Train,
  Shield,
  QrCode,
  User,
  AlertTriangle,
  ArrowLeftRight,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useAppStore } from '@/lib/store';
import { Badge } from '@/components/ui/Badge';
import { Avatar } from '@/components/ui/Avatar';
import { Shimmer } from '@/components/ui/Shimmer';

const quickActions = [
  { label: 'Scan QR', icon: QrCode, color: 'bg-emerald-soft text-emerald', href: '/app/scan' },
  { label: 'Pay Contact', icon: User, color: 'bg-blue-50 text-blue-600', href: '/app/contacts' },
  {
    label: 'To Bank',
    icon: CreditCard,
    color: 'bg-purple-50 text-purple-600',
    href: '/app/pay?mode=bank&merchant=HDFC%20Bank%20Transfer&upi=hdfcbank%40okhdfcbank&category=Bank%20Transfer',
  },
  {
    label: 'Self Transfer',
    icon: ArrowLeftRight,
    color: 'bg-amber-soft text-amber',
    href: '/app/pay?mode=self&merchant=Self%20Transfer%20(SBI)&upi=arjun.sbi%40oksbi&category=Self%20Transfer',
  },
];

const billCategories = [
  { label: 'Mobile Recharge', icon: Smartphone, color: 'bg-blue-50 text-blue-600', category: 'Recharge', merchant: 'Jio Prepaid Recharge' },
  { label: 'DTH', icon: Tv, color: 'bg-purple-50 text-purple-600', category: 'Recharge', merchant: 'Tata Play DTH' },
  { label: 'Electricity', icon: Zap, color: 'bg-amber-soft text-amber', category: 'Bills', merchant: 'BESCOM Electricity' },
  { label: 'Credit Card', icon: CreditCard, color: 'bg-emerald-soft text-emerald', category: 'Bills', merchant: 'HDFC Credit Card' },
  { label: 'Fastag', icon: Truck, color: 'bg-orange-50 text-orange-600', category: 'Travel', merchant: 'NHAI FASTag' },
  { label: 'LPG Gas', icon: Flame, color: 'bg-red-50 text-red-600', category: 'Bills', merchant: 'Indane LPG Gas' },
  { label: 'Water Bill', icon: Droplets, color: 'bg-cyan-50 text-cyan-600', category: 'Bills', merchant: 'BWSSB Water Bill' },
  { label: 'Loan Payment', icon: LandPlot, color: 'bg-indigo-50 text-indigo-600', category: 'Bills', merchant: 'SBI Loan EMI' },
];

const travelCategories = [
  { label: 'Bike/Car', icon: Bike, color: 'bg-emerald-soft text-emerald', category: 'Travel', merchant: 'Uber / Rapido Ride' },
  { label: 'Flight', icon: Plane, color: 'bg-blue-50 text-blue-600', category: 'Travel', merchant: 'IndiGo Airlines' },
  { label: 'Bus', icon: Bus, color: 'bg-amber-soft text-amber', category: 'Travel', merchant: 'KSRTC Bus Ticket' },
  { label: 'Train', icon: Train, color: 'bg-purple-50 text-purple-600', category: 'Travel', merchant: 'IRCTC Rail Connect' },
];

function ActionIcon({
  icon: Icon,
  color,
  children,
  href,
  category,
  merchant,
}: {
  icon: React.ElementType;
  color: string;
  children: React.ReactNode;
  href?: string;
  category?: string;
  merchant?: string;
}) {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => {
        if (category && merchant) {
          router.push(
            `/app/pay?category=${encodeURIComponent(category)}&merchant=${encodeURIComponent(merchant)}`
          );
        } else if (href) {
          router.push(href);
        }
      }}
      className="flex flex-col items-center gap-1.5 p-2 rounded-2xl hover:bg-slate-100/70 active:scale-95 transition-all"
      aria-label={String(children)}
    >
      <div className={cn('h-12 w-12 rounded-2xl flex items-center justify-center', color)}>
        <Icon className="h-5 w-5" aria-hidden="true" />
      </div>
      <span className="text-[11px] font-medium text-slate-700 text-center leading-tight">
        {children}
      </span>
    </button>
  );
}

export function HomeScreen() {
  const { wallet, isBalanceRevealed, toggleBalanceReveal } = useAppStore();
  const router = useRouter();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setLoading(false), 300);
    return () => clearTimeout(timer);
  }, []);

  const balance = wallet?.user?.wallet_balance ?? 24850;
  const upiId = wallet?.user?.upi_id ?? 'arjun@oksentinel';
  const city = wallet?.user?.last_city ?? 'Bengaluru';
  const warning = wallet?.multi_account_warning;
  const trustScore = wallet?.user?.trust_score ?? 96;

  return (
    <div className="flex-1 overflow-y-auto pb-24 bg-alabaster">

      {loading ? (
        <div className="px-5 py-5 space-y-5">
          <Shimmer className="h-14 w-full rounded-2xl" />
          <Shimmer className="h-44 w-full rounded-3xl" />
          <div className="grid grid-cols-4 gap-3">
            <Shimmer className="h-16 rounded-2xl" />
            <Shimmer className="h-16 rounded-2xl" />
            <Shimmer className="h-16 rounded-2xl" />
            <Shimmer className="h-16 rounded-2xl" />
          </div>
          <Shimmer className="h-36 w-full rounded-3xl" />
        </div>
      ) : (
        <div className="px-5 py-4 space-y-5">
          {/* Multi-account warning banner */}
          {warning?.triggered && (
            <button
              type="button"
              onClick={() => router.push('/app/guard')}
              className="w-full text-left bg-amber-soft border border-amber-border px-4 py-3 rounded-2xl flex items-center gap-3 hover:bg-amber-100/70 transition-colors"
            >
              <div className="p-1.5 bg-amber-100 rounded-xl flex-shrink-0">
                <AlertTriangle className="h-4 w-4 text-amber" />
              </div>
              <p className="flex-1 text-xs font-medium text-amber-900 leading-snug">
                Security Warning: {warning.accounts_count} Accounts Detected on This Device
                <span className="mx-1.5">•</span>
                <span className="font-bold underline text-amber-800">Review</span>
              </p>
            </button>
          )}

          {/* Deep Obsidian Navy Balance Card */}
          <div className="bg-obsidian rounded-3xl p-5 text-white relative overflow-hidden shadow-card-hover">
            <div className="absolute -right-4 -top-4 opacity-10">
              <Shield className="h-28 w-28" />
            </div>

            <div className="relative z-10 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-slate-300 text-xs font-medium uppercase tracking-wider">
                  SentinelPay Balance
                </span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-emerald/20 text-emerald-300 border border-emerald/30">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald animate-pulse" />
                  UPI Active
                </span>
              </div>

              <div className="flex items-center gap-3">
                <span className="text-3xl font-bold tabular-nums tracking-tight">
                  {isBalanceRevealed ? formatCurrency(balance) : maskAmount(balance)}
                </span>
                <button
                  type="button"
                  onClick={toggleBalanceReveal}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-xs font-medium text-slate-200 transition-colors"
                  aria-label={isBalanceRevealed ? 'Hide balance' : 'Reveal balance'}
                >
                  {isBalanceRevealed ? (
                    <>
                      <EyeOff className="h-3.5 w-3.5" /> Hide
                    </>
                  ) : (
                    <>
                      <Eye className="h-3.5 w-3.5" /> Reveal
                    </>
                  )}
                </button>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-white/10">
                <div className="flex items-center gap-1.5 text-slate-300 text-xs font-mono">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald" />
                  <span>{upiId}</span>
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald/15 text-emerald-300 border border-emerald/30">
                  {trustScore}% Trust Score
                </span>
              </div>
            </div>
          </div>

          {/* Transfer Money Quick Actions */}
          <section className="bg-white border border-slate-200 rounded-3xl p-4 shadow-card">
            <h2 className="text-sm font-semibold text-slate-900 mb-2 px-1">
              Transfer Money
            </h2>
            <div className="grid grid-cols-4 gap-1">
              {quickActions.map((action) => (
                <ActionIcon
                  key={action.label}
                  icon={action.icon}
                  color={action.color}
                  href={action.href}
                >
                  {action.label}
                </ActionIcon>
              ))}
            </div>
          </section>

          {/* Recharge & Pay Bills */}
          <section className="bg-white border border-slate-200 rounded-3xl p-4 shadow-card">
            <div className="flex items-center justify-between mb-2 px-1">
              <h2 className="text-sm font-semibold text-slate-900">
                Recharge & Pay Bills
              </h2>
              <Badge variant="emerald" size="sm">
                Secure AI Pre-Check
              </Badge>
            </div>
            <div className="grid grid-cols-4 gap-1">
              {billCategories.map((item) => (
                <ActionIcon
                  key={item.label}
                  icon={item.icon}
                  color={item.color}
                  category={item.category}
                  merchant={item.merchant}
                >
                  {item.label}
                </ActionIcon>
              ))}
            </div>
          </section>

          {/* Travel & Insurance */}
          <section className="bg-white border border-slate-200 rounded-3xl p-4 shadow-card">
            <h2 className="text-sm font-semibold text-slate-900 mb-2 px-1">
              Travel & Insurance
            </h2>
            <div className="grid grid-cols-4 gap-1">
              {travelCategories.map((item) => (
                <ActionIcon
                  key={item.label}
                  icon={item.icon}
                  color={item.color}
                  category={item.category}
                  merchant={item.merchant}
                >
                  {item.label}
                </ActionIcon>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
