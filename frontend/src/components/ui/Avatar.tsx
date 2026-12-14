'use client';

import { cn } from '@/lib/utils';
import { forwardRef, HTMLAttributes } from 'react';
import { getInitials } from '@/lib/utils';

export interface AvatarProps extends HTMLAttributes<HTMLDivElement> {
  src?: string;
  alt?: string;
  name?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

export const Avatar = forwardRef<HTMLDivElement, AvatarProps>(
  ({ className, src, alt, name, size = 'md', ...props }, ref) => {
    const sizes = {
      sm: 'h-8 w-8 text-xs',
      md: 'h-10 w-10 text-sm',
      lg: 'h-12 w-12 text-base',
      xl: 'h-16 w-16 text-lg',
    };
    
    const fallbackBg = 'bg-slate-200 text-slate-600';
    
    return (
      <div
        ref={ref}
        className={cn('inline-flex items-center justify-center rounded-full overflow-hidden font-medium', sizes[size], className)}
        {...props}
      >
        {src ? (
          <img
            src={src}
            alt={alt || name || 'Avatar'}
            className="h-full w-full object-cover"
          />
        ) : (
          <span className={cn(fallbackBg, 'w-full h-full flex items-center justify-center')}>
            {name ? getInitials(name) : '?'}
          </span>
        )}
      </div>
    );
  }
);

Avatar.displayName = 'Avatar';