'use client';

import { cn } from '@/lib/utils';
import { forwardRef, ButtonHTMLAttributes } from 'react';

export interface ToggleSwitchProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'type' | 'onChange'> {
  label?: string;
  description?: string;
  checked?: boolean;
  onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

export const ToggleSwitch = forwardRef<HTMLButtonElement, ToggleSwitchProps>(
  ({ className, label, description, id, checked = false, onChange, onClick, ...props }, ref) => {
    const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

    const switchButton = (
      <button
        ref={ref}
        type="button"
        role="switch"
        id={inputId}
        className={cn(
          'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-emerald/40 focus:ring-offset-2',
          checked ? 'bg-[#10B981]' : 'bg-[#CBD5E1]',
          !label && className
        )}
        aria-checked={checked}
        onClick={(e: React.MouseEvent<HTMLButtonElement>) => {
          e.preventDefault();
          onChange?.({
            target: { checked: !checked },
          } as React.ChangeEvent<HTMLInputElement>);
          onClick?.(e);
        }}
        {...props}
      >
        <span
          className={cn(
            'pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm ring-0 transition-transform duration-200 ease-in-out',
            checked ? 'translate-x-5' : 'translate-x-0.5'
          )}
        />
      </button>
    );

    if (!label) {
      return switchButton;
    }

    return (
      <label className={cn('flex items-center justify-between cursor-pointer', className)}>
        <div className="flex-1 pr-4">
          <p className="font-medium text-slate-900">{label}</p>
          {description && <p className="text-sm text-slate-500 mt-0.5">{description}</p>}
        </div>
        {switchButton}
      </label>
    );
  }
);

ToggleSwitch.displayName = 'ToggleSwitch';
