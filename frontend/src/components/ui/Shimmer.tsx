'use client';

import { cn } from '@/lib/utils';

export function Shimmer({ className, ...props }: React.HTMLAttributes<HTMLDivElement> & { className?: string }) {
  return (
    <div
      className={cn('shimmer rounded', className)}
      {...props}
    />
  );
}

export function ShimmerCard({ className, ...props }: React.HTMLAttributes<HTMLDivElement> & { className?: string }) {
  return (
    <div className={cn('card', className)} {...props}>
      <div className="px-6 py-4 space-y-4">
        <Shimmer className="h-4 w-3/4" />
        <Shimmer className="h-4 w-1/2" />
        <Shimmer className="h-4 w-5/6" />
      </div>
    </div>
  );
}

export function ShimmerList({ count = 3, className, ...props }: React.HTMLAttributes<HTMLDivElement> & { count?: number; className?: string }) {
  return (
    <div className={cn('space-y-3', className)} {...props}>
      {Array.from({ length: count }).map((_, i) => (
        <ShimmerCard key={i} />
      ))}
    </div>
  );
}

export function ShimmerCircle({ className, size = 'h-12 w-12', ...props }: React.HTMLAttributes<HTMLDivElement> & { size?: string; className?: string }) {
  return (
    <Shimmer className={cn('rounded-full', size, className)} {...props} />
  );
}