'use client';

import { useState, useEffect } from 'react';
import { cn } from '@/lib/utils';
import { AlertTriangle, CheckCircle2, Lock } from 'lucide-react';
import { useAppStore } from '@/lib/store';
import { Button } from '@/components/ui/Button';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { DigitInput } from '@/components/ui/DigitInput';
import { formatCurrency } from '@/lib/utils';

interface StepUpPinProps {
  isOpen: boolean;
  onClose: () => void;
  amount: number;
  onVerify: (pin: string) => Promise<void>;
}

export function StepUpPin({ isOpen, onClose, amount, onVerify }: StepUpPinProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const { currentPayment } = useAppStore();

  useEffect(() => {
    setPin('');
    setError(false);
  }, [isOpen]);

  const handleVerify = async () => {
    if (pin.length !== 4) {
      setError(true);
      return;
    }

    setIsVerifying(true);
    setError(false);

    try {
      await onVerify(pin);
      onClose();
    } catch (err) {
      setError(true);
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title="Enter 4-Digit Security PIN"
      description="Verify your identity to complete this challenged payment"
      variant="pin"
      actionButton={{
        label: `Verify & Pay ${formatCurrency(amount)}`,
        onClick: handleVerify,
        disabled: pin.length !== 4 || isVerifying,
        loading: isVerifying,
      }}
      secondaryActionButton={{
        label: 'Cancel',
        onClick: onClose,
      }}
    >
      <div className="space-y-4">
        <div className="flex items-center gap-3 p-4 bg-amber-50 rounded-xl border border-amber-100">
          <div className="p-2 bg-amber-100 rounded-xl">
            <Lock className="h-5 w-5 text-amber" />
          </div>
          <div>
            <p className="font-medium text-slate-900">Step-Up Verification Required</p>
            <p className="text-sm text-slate-600">
              This transaction was flagged for additional verification.
              Enter your UPI PIN to proceed.
            </p>
          </div>
        </div>

        <DigitInput
          length={4}
          value={pin}
          onChange={setPin}
          onComplete={handleVerify}
          autoFocus
          error={error}
          disabled={isVerifying}
        />

        {error && (
          <div className="flex items-center gap-2 text-crimson text-sm p-3 bg-crimson-50 rounded-xl">
            <AlertTriangle className="h-4 w-4 flex-shrink-0" />
            <span>Invalid PIN. Please try again. (Demo: 1234 or 4819)</span>
          </div>
        )}

        <div className="flex items-center gap-2 text-sm text-slate-500 p-3 bg-slate-50 rounded-xl">
          <CheckCircle2 className="h-4 w-4 text-emerald flex-shrink-0" />
          <span>Demo PINs: 1234 or 4819</span>
        </div>
      </div>
    </BottomSheet>
  );
}