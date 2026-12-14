'use client';

import { ReactNode } from 'react';

export function MobileShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-desktop-bg flex items-center justify-center py-4 px-4 sm:px-0">
      <div className="mobile-shell relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-slate-50 to-white" />
        <div className="relative z-10 flex flex-col min-h-screen">
          {children}
        </div>
      </div>
    </div>
  );
}

export function SafeArea({ children }: { children: ReactNode }) {
  return (
    <div className="flex-1 overflow-y-auto pb-24">
      {children}
    </div>
  );
}