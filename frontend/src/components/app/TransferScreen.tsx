'use client';

import { useState } from 'react';
import { cn } from '@/lib/utils';
import { 
  CheckCircle2, 
  MapPin, 
  Shield, 
  Wifi, 
  AlertTriangle,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { useAppStore } from '@/lib/store';
import { formatCurrency } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { ToggleSwitch } from '@/components/ui/ToggleSwitch';
import { Badge } from '@/components/ui/Badge';
import { formatUPI } from '@/lib/utils';

const DEMO_MERCHANT = {
  name: 'Nandini Tea Stall',
  upi: 'nandini@okicici',
  category: 'Food & Beverages',
};

export function TransferScreen({ onBack }: { onBack: () => void }) {
  const { 
    simulateWeakNetwork, 
    setSimulateWeakNetwork,
    spoofLocationDelhi, 
    setSpoofLocationDelhi,
    newUnrecognizedDevice, 
    setNewUnrecognizedDevice,
    setCurrentPayment,
  } = useAppStore();
  
  const [amount, setAmount] = useState('1250');
  const [note, setNote] = useState('');
  const [showSimulator, setShowSimulator] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || parseFloat(amount) <= 0) return;
    
    setIsSubmitting(true);
    try {
      const idempotency_key = `idem-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
      
      const response = await fetch('/api/backend/payments/initiate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipient_upi: DEMO_MERCHANT.upi,
          recipient_name: DEMO_MERCHANT.name,
          category: DEMO_MERCHANT.category,
          amount: parseFloat(amount),
          idempotency_key,
          device_fp: newUnrecognizedDevice ? `FP-NEW-${Math.random().toString(36).slice(2, 6).toUpperCase()}` : 'FP-882A',
          city: spoofLocationDelhi ? 'Delhi' : 'Bengaluru',
          ip_address: '103.21.124.18',
          simulate_weak_network: simulateWeakNetwork,
          spoof_location_delhi: spoofLocationDelhi,
          new_unrecognized_device: newUnrecognizedDevice,
        }),
      });
      
      const data = await response.json();
      setCurrentPayment(data);
    } catch (error) {
      console.error('Payment failed:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto pb-24">
      {/* Header */}
      <header className="px-6 py-4 border-b border-slate-200 bg-white/80 backdrop-blur sticky top-0 z-10">
        <button onClick={onBack} className="btn-ghost p-2" aria-label="Back">
          <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </button>
      </header>

      <div className="px-6 py-4 space-y-4">
        {/* Merchant Card */}
        <div className="card-lg p-4 flex items-center gap-4">
          <div className="p-3 bg-emerald-100 rounded-2xl">
            <CheckCircle2 className="h-7 w-7 text-emerald" />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-slate-900 truncate">{DEMO_MERCHANT.name}</h3>
            <p className="text-sm text-slate-500 font-mono">{formatUPI(DEMO_MERCHANT.upi)}</p>
            <Badge variant="emerald" size="sm" className="mt-1">
              <CheckCircle2 className="h-3 w-3 mr-1" /> Verified Merchant
            </Badge>
          </div>
          <div className="p-2 bg-slate-100 rounded-xl">
            <Shield className="h-5 w-5 text-emerald" />
          </div>
        </div>

        {/* Amount Card */}
        <div className="card-lg p-6 space-y-6">
          <div className="text-center">
            <label className="text-sm font-medium text-slate-500 mb-2 block">Amount</label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-3xl font-bold text-slate-400">₹</span>
              <input
                type="number"
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full pl-10 pr-4 py-4 text-4xl font-bold text-center text-slate-900 bg-transparent border-0 focus:outline-none focus:ring-0 placeholder:text-slate-300"
                placeholder="0.00"
                min="1"
                max="100000"
                step="0.01"
              />
            </div>
            <p className="text-sm text-slate-500 mt-2">Available: ₹24,850.00</p>
          </div>

          <Input
            label="Payment Note (Optional)"
            placeholder="Enter a note for this payment"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={50}
          />
        </div>

        {/* Live Telemetry */}
        <div className="card p-4 bg-emerald-50 border-emerald-100 flex items-center gap-3">
          <div className="p-2 bg-emerald-100 rounded-xl">
            <Shield className="h-5 w-5 text-emerald" />
          </div>
          <div className="flex-1">
            <p className="font-medium text-emerald-900">Live Telemetry</p>
            <div className="flex flex-wrap gap-2 mt-1 text-sm">
              <Badge variant="emerald" size="sm">
                <CheckCircle2 className="h-3 w-3 mr-1" /> Device Verified
              </Badge>
              <Badge variant="emerald" size="sm">
                <MapPin className="h-3 w-3 mr-1" /> Bengaluru
              </Badge>
              <Badge variant="emerald" size="sm">
                <Wifi className="h-3 w-3 mr-1" /> IP Safe
              </Badge>
            </div>
          </div>
        </div>

        {/* Demo Simulator Controls */}
        <div className="card-lg">
          <button
            onClick={() => setShowSimulator(!showSimulator)}
            className="w-full px-6 py-4 flex items-center justify-between"
            aria-expanded={showSimulator}
          >
            <div className="flex items-center gap-3">
              <div className="p-2 bg-slate-100 rounded-xl">
                <AlertTriangle className="h-5 w-5 text-amber" />
              </div>
              <span className="font-medium text-slate-900">Demo Simulator Controls</span>
            </div>
            {showSimulator ? (
              <ChevronUp className="h-5 w-5 text-slate-500" />
            ) : (
              <ChevronDown className="h-5 w-5 text-slate-500" />
            )}
          </button>
          
          {showSimulator && (
            <div className="px-6 pb-6 space-y-4 border-t border-slate-200 animate-slide-down">
              <ToggleSwitch
                label="Simulate Weak Network"
                description="Triggers 3.5s timeout with polling recovery"
                checked={simulateWeakNetwork}
                onChange={(e) => setSimulateWeakNetwork(e.target.checked)}
              />
              <ToggleSwitch
                label="Spoof Location: Delhi"
                description="Simulates impossible travel from Bengaluru"
                checked={spoofLocationDelhi}
                onChange={(e) => setSpoofLocationDelhi(e.target.checked)}
              />
              <ToggleSwitch
                label="New Unrecognized Device"
                description="Uses a new device fingerprint"
                checked={newUnrecognizedDevice}
                onChange={(e) => setNewUnrecognizedDevice(e.target.checked)}
              />
            </div>
          )}
        </div>

        {/* Pay Button */}
        <form onSubmit={handleSubmit}>
          <Button
            type="submit"
            fullWidth
            size="xl"
            loading={isSubmitting}
            disabled={!amount || parseFloat(amount) <= 0 || isSubmitting}
          >
            Pay {formatCurrency(parseFloat(amount || '0'))} Securely
          </Button>
        </form>
      </div>
    </div>
  );
}