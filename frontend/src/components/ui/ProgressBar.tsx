'use client';

import { cn } from '@/lib/utils';

interface ProgressBarProps {
  progress: number;
  variant?: 'default' | 'amber' | 'emerald' | 'crimson';
  className?: string;
  animate?: boolean;
}

export function ProgressBar({ 
  progress, 
  variant = 'default', 
  className,
  animate = true 
}: ProgressBarProps) {
  const variants = {
    default: 'bg-emerald',
    amber: 'bg-amber',
    emerald: 'bg-emerald',
    crimson: 'bg-crimson',
  };

  return (
    <div className={cn('w-full h-2 rounded-full bg-slate-200 overflow-hidden', className)}>
      <div
        className={cn(
          'h-full rounded-full transition-all duration-500 ease-out',
          variants[variant],
          animate ? 'animate-progress' : ''
        )}
        style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
        role="progressbar"
        aria-valuenow={progress}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`Progress: ${Math.round(progress)}%`}
      />
    </div>
  );
}

interface ShimmerProgressBarProps {
  className?: string;
}

export function ShimmerProgressBar({ className }: ShimmerProgressBarProps) {
  return (
    <div className={cn('w-full h-2 rounded-full bg-slate-200 overflow-hidden', className)}>
      <div className="h-full w-full shimmer rounded-full" />
    </div>
  );
}