'use client';

import { cn } from '@/lib/utils';
import { AlertTriangle, XCircle, Shield, MapPin, Cpu, Zap } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { Badge } from '@/components/ui/Badge';

interface PaymentBlockedProps {
  isOpen: boolean;
  onClose: () => void;
  riskScore: number;
  reasons: string[];
  onDismiss: () => void;
}

const reasonIcons: Record<string, React.ElementType> = {
  'Unrecognized device login': Shield,
  'Impossible travel': MapPin,
  'AI Risk Score': Cpu,
  'Device or session has been revoked': Shield,
  'High transaction velocity': Zap,
  'Repeated recent failures': AlertTriangle,
  'Multi-account device': Shield,
};

export function PaymentBlocked({ isOpen, onClose, riskScore, reasons, onDismiss }: PaymentBlockedProps) {
  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title="Payment Blocked Before Debit"
      description={`AI Risk Score: ${riskScore.toFixed(2)} — Transaction declined to protect your funds`}
      variant="blocked"
      actionButton={{
        label: 'Dismiss & Review Devices',
        onClick: () => {
          onDismiss();
          onClose();
        },
        variant: 'crimson',
      }}
    >
      <div className="space-y-4">
        <div className="p-4 bg-crimson-50 rounded-xl border border-crimson-100">
          <div className="flex items-center gap-3 mb-3">
            <div className="p-3 bg-crimson-100 rounded-xl">
              <XCircle className="h-6 w-6 text-crimson" />
            </div>
            <div>
              <p className="font-semibold text-crimson-900">Transaction Declined</p>
              <p className="text-sm text-crimson-700">
                This payment was blocked before any money left your account.
              </p>
            </div>
          </div>
          
          <Badge variant="crimson" className="w-fit">
            Risk Score: {riskScore.toFixed(2)}
          </Badge>
        </div>

        <div className="space-y-2">
          <p className="font-medium text-slate-900">Reasons:</p>
          <ul className="space-y-2" role="list">
            {reasons.map((reason, index) => {
              const Icon = reasonIcons[reason.split(' (')[0]] || AlertTriangle;
              return (
                <li key={index} className="flex items-start gap-3 p-3 bg-slate-50 rounded-xl">
                  <div className={cn(
                    'p-2 rounded-xl flex-shrink-0',
                    reason.includes('AI Risk') ? 'bg-crimson-100 text-crimson' : 
                    reason.includes('Impossible') ? 'bg-amber-100 text-amber' :
                    'bg-crimson-100 text-crimson'
                  )}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="text-sm text-slate-700 leading-relaxed mt-0.5">{reason}</span>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-100">
          <div className="flex items-center gap-2 text-sm text-emerald-800">
            <Shield className="h-4 w-4 flex-shrink-0" />
            <span>
              Your money is safe. No amount was debited from your wallet.
            </span>
          </div>
        </div>
      </div>
    </BottomSheet>
  );
}