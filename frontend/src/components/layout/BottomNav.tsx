'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { Home, History, QrCode, Shield, User } from 'lucide-react';

const navItems = [
  { href: '/app', label: 'Home', icon: Home },
  { href: '/app/history', label: 'History', icon: History },
  { href: '/app/scan', label: 'Scan QR', icon: QrCode, elevated: true },
  { href: '/app/guard', label: 'Guard', icon: Shield },
  { href: '/app/profile', label: 'Profile', icon: User },
];

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 max-w-[420px] mx-auto bg-white/95 backdrop-blur border-t border-slate-200 z-30"
      role="navigation"
      aria-label="Main navigation"
    >
      <div className="flex items-center justify-around h-16 px-2 pb-1">
        {navItems.map((item) => {
          const isActive =
            item.href === '/app'
              ? pathname === '/app'
              : pathname.startsWith(item.href);
          const Icon = item.icon;

          if (item.elevated) {
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'relative -mt-5 flex flex-col items-center justify-center',
                  'transition-transform duration-200 hover:scale-105 active:scale-95'
                )}
                aria-label={item.label}
                aria-current={isActive ? 'page' : undefined}
              >
                <div className="h-14 w-14 rounded-full bg-emerald text-white shadow-lg shadow-emerald/30 flex items-center justify-center border-4 border-white">
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </div>
                <span className="text-[11px] font-semibold text-emerald mt-0.5">
                  {item.label}
                </span>
              </Link>
            );
          }

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex flex-col items-center justify-center gap-1 px-3 py-1.5 rounded-xl transition-colors duration-200',
                isActive ? 'text-emerald' : 'text-slate-500 hover:text-slate-700'
              )}
              aria-current={isActive ? 'page' : undefined}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              <span className={cn('text-[11px] font-medium', isActive && 'font-semibold')}>
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
