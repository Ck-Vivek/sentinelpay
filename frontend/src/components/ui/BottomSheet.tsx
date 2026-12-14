'use client';

import { cn } from '@/lib/utils';
import { X, CheckCircle, AlertTriangle, Loader2 } from 'lucide-react';
import { Button } from './Button';
import { Shimmer } from './Shimmer';
import { useEffect, useRef } from 'react';

interface BottomSheetProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  variant?: 'default' | 'timeout' | 'pin' | 'blocked';
  actionButton?: {
    label: string;
    onClick: () => void;
    variant?: 'primary' | 'crimson';
    disabled?: boolean;
    loading?: boolean;
  };
  secondaryActionButton?: {
    label: string;
    onClick: () => void;
  };
}

export function BottomSheet({
  isOpen,
  onClose,
  title,
  description,
  children,
  variant = 'default',
  actionButton,
  secondaryActionButton,
}: BottomSheetProps) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    
    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
    }
    
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const variantStyles = {
    default: 'bg-white',
    timeout: 'bg-amber-50 border-amber-200',
    pin: 'bg-amber-50 border-amber-200',
    blocked: 'bg-crimson-50 border-crimson-200',
  };

  const iconMap = {
    default: null,
    timeout: AlertTriangle,
    pin: AlertTriangle,
    blocked: AlertTriangle,
  };

  const Icon = iconMap[variant];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="bottom-sheet-title"
    >
      <div
        ref={overlayRef}
        className="absolute inset-0 bg-black/30 backdrop-blur-sm"
        aria-hidden="true"
      />
      <div
        ref={contentRef}
        className={cn(
          'relative w-full max-w-[420px] mx-auto rounded-t-3xl shadow-2xl border border-slate-200',
          'animate-slide-up',
          variantStyles[variant]
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div className="flex items-center gap-3">
            {Icon && (
              <div className={cn(
                'p-2 rounded-xl',
                variant === 'blocked' ? 'bg-crimson-100 text-crimson' : 'bg-amber-100 text-amber'
              )}>
                <Icon className="h-5 w-5" />
              </div>
            )}
            <div>
              <h2 id="bottom-sheet-title" className="text-lg font-semibold text-slate-900">
                {title}
              </h2>
              {description && (
                <p className="text-sm text-slate-500">{description}</p>
              )}
            </div>
          </div>
          <button
            onClick={onClose}
            className="btn-ghost p-2 rounded-xl"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        
        <div className="px-6 py-4">
          {children}
        </div>

        {(actionButton || secondaryActionButton) && (
          <div className="px-6 pb-6 pt-2 space-y-3 border-t border-slate-200">
            {actionButton && (
              <Button
                fullWidth
                variant={actionButton.variant || 'primary'}
                onClick={actionButton.onClick}
                disabled={actionButton.disabled}
                loading={actionButton.loading}
              >
                {actionButton.label}
              </Button>
            )}
            {secondaryActionButton && (
              <Button
                fullWidth
                variant="ghost"
                onClick={secondaryActionButton.onClick}
              >
                {secondaryActionButton.label}
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}