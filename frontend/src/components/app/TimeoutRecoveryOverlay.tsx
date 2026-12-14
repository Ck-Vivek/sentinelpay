'use client';

import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';
import { Loader2, WifiOff, AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';
import { useAppStore } from '@/lib/store';
import { Button } from '@/components/ui/Button';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { ShimmerProgressBar } from '@/components/ui/ProgressBar';
import { formatCurrency } from '@/lib/utils';

interface TimeoutRecoveryProps {
  isOpen: boolean;
  onClose: () => void;
  amount: number;
  onDismiss: () => void;
}

export function TimeoutRecovery({ isOpen, onClose, amount, onDismiss }: TimeoutRecoveryProps) {
  const { currentPayment, setIsPolling, setPollingOrderId, setCurrentPayment } = useAppStore();
  const [pollCount, setPollCount] = useState(0);
  const [status, setStatus] = useState<'polling' | 'success' | 'failed'>('polling');

  useEffect(() => {
    if (!isOpen) return;
    
    const orderId = currentPayment?.order_id;
    if (!orderId) return;

    setIsPolling(true);
    setPollingOrderId(orderId);
    setPollCount(0);
    setStatus('polling');

    const poll = async () => {
      try {
        const response = await fetch(`/api/backend/payments/${orderId}/status`);
        const data = await response.json();
        
        setPollCount((c) => c + 1);
        
        if (data.status === 'PAID') {
          setStatus('success');
          setCurrentPayment(data);
          setTimeout(() => {
            onDismiss();
            onClose();
          }, 1500);
        } else if (data.status === 'FAILED') {
          setStatus('failed');
          setCurrentPayment(data);
        } else {
          // Continue polling
          setTimeout(poll, 1500);
        }
      } catch (error) {
        console.error('Polling error:', error);
        setTimeout(poll, 2000);
      }
    };

    poll();

    return () => {
      setIsPolling(false);
      setPollingOrderId(null);
    };
  }, [isOpen, currentPayment, onClose, onDismiss, setIsPolling, setPollingOrderId, setCurrentPayment]);

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title="Timeout Recovery – Polling Status"
      description={`Weak Network — Verifying your payment... Please do not pay again`}
      variant="timeout"
      actionButton={{
        label: `Pay ${formatCurrency(amount)} (Locked)`,
        onClick: () => {},
        disabled: true,
        variant: 'primary',
      }}
      secondaryActionButton={{
        label: 'Cancel & Go Back',
        onClick: onClose,
      }}
    >
      <div className="space-y-4">
        <ShimmerProgressBar className="h-3" />
        
        <div className="flex items-center gap-3 p-4 bg-slate-50 rounded-xl">
          <div className="p-2 bg-amber-100 rounded-xl">
            {status === 'polling' && <Loader2 className="h-6 w-6 text-amber animate-spin" />}
            {status === 'success' && <CheckCircle2 className="h-6 w-6 text-emerald" />}
            {status === 'failed' && <XCircle className="h-6 w-6 text-crimson" />}
          </div>
          <div className="flex-1">
            <p className="font-medium text-slate-900">
              {status === 'polling' && `Polling attempt ${pollCount}...`}
              {status === 'success' && 'Payment confirmed!'}
              {status === 'failed' && 'Payment failed. Please try again.'}
            </p>
            <p className="text-sm text-slate-500">
              {status === 'polling' && 'Checking payment status with bank...'}
              {status === 'success' && 'Your payment has been processed successfully.'}
              {status === 'failed' && 'The transaction could not be completed.'}
            </p>
          </div>
        </div>

        <div className="text-center text-sm text-slate-500">
          <WifiOff className="h-4 w-4 mx-auto mb-1 opacity-50" />
          <p>Weak network detected. Automatic recovery in progress.</p>
        </div>
      </div>
    </BottomSheet>
  );
}