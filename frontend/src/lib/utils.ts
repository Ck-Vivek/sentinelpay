import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatCurrencyCompact(amount: number): string {
  if (amount >= 10000000) {
    return `₹${(amount / 10000000).toFixed(1)}Cr`;
  }
  if (amount >= 100000) {
    return `₹${(amount / 100000).toFixed(1)}L`;
  }
  if (amount >= 1000) {
    return `₹${(amount / 1000).toFixed(1)}K`;
  }
  return `₹${amount}`;
}

export function maskAmount(amount: number): string {
  return '₹ ••••';
}

export function formatUPI(upi: string): string {
  const [user, domain] = upi.split('@');
  if (user.length <= 3) return upi;
  return `${user.slice(0, 3)}***@${domain}`;
}

export function generateIdempotencyKey(): string {
  return `idem-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
}

export function getInitials(name: string): string {
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

export function getRiskColor(score: number): 'emerald' | 'amber' | 'crimson' {
  if (score < 0.45) return 'emerald';
  if (score < 0.75) return 'amber';
  return 'crimson';
}

export function getRiskLabel(score: number): string {
  if (score < 0.45) return 'Approved';
  if (score < 0.75) return 'Challenged';
  return 'Blocked';
}

export function getStatusColor(status: string): 'emerald' | 'amber' | 'crimson' | 'slate' {
  switch (status) {
    case 'PAID':
    case 'APPROVE':
      return 'emerald';
    case 'HELD_FOR_REVIEW':
    case 'CHALLENGE':
      return 'amber';
    case 'FAILED':
    case 'DECLINE':
      return 'crimson';
    default:
      return 'slate';
  }
}