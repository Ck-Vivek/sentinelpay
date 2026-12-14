'use client';

import { useEffect, useRef, KeyboardEvent } from 'react';
import { cn } from '@/lib/utils';

interface DigitInputProps {
  length?: number;
  value: string;
  onChange: (value: string) => void;
  onComplete?: (value: string) => void;
  autoFocus?: boolean;
  disabled?: boolean;
  error?: boolean;
}

export function DigitInput({
  length = 4,
  value,
  onChange,
  onComplete,
  autoFocus = false,
  disabled = false,
  error = false,
}: DigitInputProps) {
  const inputsRef = useRef<HTMLInputElement[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (autoFocus && containerRef.current) {
      const firstInput = containerRef.current.querySelector('input') as HTMLInputElement;
      firstInput?.focus();
    }
  }, [autoFocus]);

  useEffect(() => {
    if (value.length === length && onComplete) {
      onComplete(value);
    }
  }, [value, length, onComplete]);

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>, index: number) => {
    if (disabled) return;
    
    if (e.key >= '0' && e.key <= '9') {
      e.preventDefault();
      const newValue = value.slice(0, index) + e.key + value.slice(index + 1);
      onChange(newValue);
      
      if (index < length - 1) {
        inputsRef.current[index + 1]?.focus();
      } else {
        inputsRef.current[index]?.blur();
      }
    } else if (e.key === 'Backspace') {
      if (value[index] || index === 0) {
        e.preventDefault();
        const newValue = value.slice(0, index) + '' + value.slice(index + 1);
        onChange(newValue);
        
        if (index > 0) {
          inputsRef.current[index - 1]?.focus();
        }
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      inputsRef.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < length - 1) {
      inputsRef.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    if (disabled) return;
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, length);
    if (pasted.length > 0) {
      onChange(pasted.padEnd(length, ''));
      inputsRef.current[Math.min(pasted.length, length - 1)]?.focus();
    }
  };

  return (
    <div
      ref={containerRef}
      className="flex items-center justify-center gap-3"
      role="group"
      aria-label="Security PIN"
    >
      {Array.from({ length }).map((_, i) => (
        <input
          key={i}
          ref={(el) => { if (el) inputsRef.current[i] = el; }}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={1}
          value={value[i] || ''}
          onKeyDown={(e) => handleKeyDown(e, i)}
          onPaste={handlePaste}
          onFocus={(e) => e.target.select()}
          disabled={disabled}
          className={cn(
            'digit-box text-center',
            value[i] && 'filled',
            error && 'border-crimson focus:ring-crimson-500 focus:border-crimson'
          )}
          aria-label={`Digit ${i + 1}`}
          autoComplete="one-time-code"
        />
      ))}
    </div>
  );
}