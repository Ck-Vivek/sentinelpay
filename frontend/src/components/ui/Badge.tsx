'use client';

import { cn } from '@/lib/utils';
import { forwardRef, HTMLAttributes } from 'react';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: 'emerald' | 'amber' | 'crimson' | 'slate' | 'obsidian';
  size?: 'sm' | 'md';
}

export const Badge = forwardRef<HTMLSpanElement, BadgeProps>(
  ({ className, variant = 'emerald', size = 'md', children, ...props }, ref) => {
    const variants = {
      emerald: 'badge-emerald',
      amber: 'badge-amber',
      crimson: 'badge-crimson',
      slate: 'bg-slate-100 text-slate-700 border border-slate-200',
      obsidian: 'bg-obsidian text-white',
    };
    
    const sizes = {
      sm: 'px-2 py-0.5 text-xs',
      md: 'px-2.5 py-1 text-sm',
    };
    
    return (
      <span
        ref={ref}
        className={cn('inline-flex items-center font-medium rounded-full border', variants[variant], sizes[size], className)}
        {...props}
      >
        {children}
      </span>
    );
  }
);

Badge.displayName = 'Badge';