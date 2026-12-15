import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { api } from './api';
import type {
  WalletResponse,
  Transaction,
  UserDevice,
  InitiatePaymentResponse,
  AnalystReview,
  BlockedVpa,
  FraudFeedbackEntry,
  AuthSession,
  AuthAlert,
  FlaggedLoginEvent,
} from './types';

const now = Date.now();
const minsAgo = (m: number) => new Date(now - m * 60_000).toISOString();
const yesterdayIso = () => {
  const d = new Date(now - 86_400_000);
  return d.toISOString();
};
const dec10Iso = () => {
  const d = new Date('2026-12-10T18:30:00+05:30');
  return d.toISOString();
};

export const INITIAL_DEVICES: UserDevice[] = [
  {
    id: 'dev-arjun-pixel8',
    device_fp: 'FP-882A',
    device_label: 'Pixel 8 Pro (Current)',
    ip_address: '103.21.124.18',
    city: 'Bengaluru',
    is_trusted: true,
    is_revoked: false,
    last_seen_at: minsAgo(1),
    accounts_on_device: 3,
  },
  {
    id: 'dev-arjun-chrome-mumbai',
    device_fp: 'FP-WEB-91C',
    device_label: 'Chrome Web',
    ip_address: '49.36.88.204',
    city: 'Mumbai',
    is_trusted: false,
    is_revoked: false,
    last_seen_at: minsAgo(2),
    accounts_on_device: 1,
  },
];

export const INITIAL_WALLET: WalletResponse = {
  user: {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Arjun Kumar',
    upi_id: 'arjun@oksentinel',
    phone: '+91 98765 43210',
    wallet_balance: 100.0,
    avg_spend: 150.0,
    last_city: 'Bengaluru',
    trust_score: 96,
  },
  multi_account_warning: {
    device_fp: 'FP-882A',
    accounts_count: 3,
    triggered: true,
    message: 'Security Warning: 3 Accounts Detected on This Device',
  },
  linked_banks: [
    { bank_name: 'State Bank of India', masked_account: '•••• 4321', primary: true },
    { bank_name: 'HDFC Bank', masked_account: '•••• 8821', primary: false },
  ],
  devices: INITIAL_DEVICES,
};

export const INITIAL_TRANSACTIONS: Transaction[] = [
  {
    order_id: 'ord-seed-001',
    payment_id: 'pay-seed-001',
    recipient_upi: 'nandini@okicici',
    recipient_name: 'Nandini Tea Stall',
    category: 'Food & Beverages',
    amount: 85.0,
    status: 'PAID',
    idempotency_key: 'seed-idem-001',
    decision: 'APPROVE',
    risk_score: 0.08,
    risk_reasons: ['Trusted device verified', 'Normal spend pattern in Bengaluru'],
    device_fp: 'FP-882A',
    ip_address: '103.21.124.18',
    city: 'Bengaluru',
    latency_ms: 34,
    created_at: minsAgo(18),
    review: null,
  },
  {
    order_id: 'ord-seed-002',
    payment_id: 'pay-seed-002',
    recipient_upi: 'priya@oksentinel',
    recipient_name: 'Priya Sharma',
    category: 'P2P Received',
    amount: 450.0,
    status: 'RECEIVED',
    idempotency_key: 'seed-idem-002',
    decision: 'APPROVE',
    risk_score: 0.04,
    risk_reasons: ['Verified P2P sender', 'Trusted contact'],
    device_fp: 'FP-882A',
    ip_address: '103.21.124.18',
    city: 'Bengaluru',
    latency_ms: 22,
    created_at: minsAgo(45),
    review: null,
  },
  {
    order_id: 'ord-seed-003',
    payment_id: 'pay-seed-003',
    recipient_upi: 'refund-helpdesk@okaxis',
    recipient_name: 'UPI Refund Helpdesk',
    category: 'Fraud Blocked',
    amount: 499.0,
    status: 'FAILED',
    idempotency_key: 'seed-idem-003',
    decision: 'DECLINE',
    risk_score: 0.96,
    risk_reasons: [
      'Fake bank support ID trying to trick you into a refund scam, combined with an unusual location jump.',
    ],
    device_fp: 'FP-UNK-77X',
    ip_address: '182.73.19.44',
    city: 'Delhi',
    latency_ms: 31,
    created_at: minsAgo(60),
    review: null,
  },
  {
    order_id: 'ord-seed-004',
    payment_id: 'pay-seed-004',
    recipient_upi: 'bmrcl@okicici',
    recipient_name: 'Metro Mobility',
    category: 'Transit',
    amount: 120.0,
    status: 'PAID',
    idempotency_key: 'seed-idem-004',
    decision: 'APPROVE',
    risk_score: 0.05,
    risk_reasons: ['Trusted device verified', 'Routine commute merchant'],
    device_fp: 'FP-882A',
    ip_address: '103.21.124.18',
    city: 'Bengaluru',
    latency_ms: 29,
    created_at: minsAgo(120),
    review: null,
  },
  {
    order_id: 'ord-seed-005',
    payment_id: 'pay-seed-005',
    recipient_upi: 'kyc-verify@ybl',
    recipient_name: 'KYC Verification Desk',
    category: 'Fraud Blocked',
    amount: 350.0,
    status: 'FAILED',
    idempotency_key: 'seed-idem-005',
    decision: 'DECLINE',
    risk_score: 0.92,
    risk_reasons: [
      'Suspicious KYC scam ID with an altered QR code, requested repeatedly from an unknown phone.',
    ],
    device_fp: 'FP-WEB-91C',
    ip_address: '49.36.88.204',
    city: 'Mumbai',
    latency_ms: 35,
    created_at: minsAgo(180),
    review: null,
  },
  {
    order_id: 'ord-seed-006',
    payment_id: 'pay-seed-006',
    recipient_upi: 'rohan@oksentinel',
    recipient_name: 'Rohan Verma',
    category: 'P2P Received',
    amount: 200.0,
    status: 'RECEIVED',
    idempotency_key: 'seed-idem-006',
    decision: 'APPROVE',
    risk_score: 0.06,
    risk_reasons: ['Verified P2P sender', 'Trusted contact'],
    device_fp: 'FP-882A',
    ip_address: '103.21.124.18',
    city: 'Bengaluru',
    latency_ms: 24,
    created_at: minsAgo(240),
    review: null,
  },
  {
    order_id: 'ord-seed-007',
    payment_id: 'pay-seed-007',
    recipient_upi: 'swiggy@okhdfcbank',
    recipient_name: 'Swiggy Instamart',
    category: 'Groceries',
    amount: 245.0,
    status: 'PAID',
    idempotency_key: 'seed-idem-007',
    decision: 'APPROVE',
    risk_score: 0.12,
    risk_reasons: ['Trusted device verified', 'Consistent velocity'],
    device_fp: 'FP-882A',
    ip_address: '103.21.124.18',
    city: 'Bengaluru',
    latency_ms: 36,
    created_at: minsAgo(300),
    review: null,
  },
  {
    order_id: 'ord-seed-008',
    payment_id: 'pay-seed-008',
    recipient_upi: 'croma@okaxis',
    recipient_name: 'Croma Accessories',
    category: 'Electronics',
    amount: 490.0,
    status: 'HELD_FOR_REVIEW',
    idempotency_key: 'seed-idem-008',
    decision: 'CHALLENGE',
    risk_score: 0.58,
    risk_reasons: [
      'First time paying this merchant for a higher amount, and your login location suddenly changed from Bengaluru to Delhi.',
    ],
    device_fp: 'FP-882A',
    ip_address: '117.201.44.91',
    city: 'Delhi',
    latency_ms: 41,
    created_at: yesterdayIso(),
    review: null,
  },
];

interface AppState {
  // Wallet & User
  wallet: WalletResponse;
  setWallet: (wallet: WalletResponse) => void;
  debitWallet: (amount: number) => void;
  clearMultiAccountWarning: () => void;

  // Transactions
  transactions: Transaction[];
  setTransactions: (transactions: Transaction[]) => void;
  addTransaction: (transaction: Transaction) => void;
  updateTransaction: (orderId: string, updates: Partial<Transaction>) => void;
  setTransactionReview: (paymentId: string, review: AnalystReview) => void;

  // Devices
  devices: UserDevice[];
  setDevices: (devices: UserDevice[]) => void;
  revokeDevice: (deviceId: string) => void;

  // Metrics
  doubleChargesPrevented: number;
  incrementDoubleChargesPrevented: (by?: number) => void;

  // UI & Security Preferences
  isBalanceRevealed: boolean;
  toggleBalanceReveal: () => void;
  biometricLock: boolean;
  setBiometricLock: (value: boolean) => void;

  // Simulator toggles
  highAmountDemo: boolean;
  setHighAmountDemo: (value: boolean) => void;
  simulateWeakNetwork: boolean;
  setSimulateWeakNetwork: (value: boolean) => void;
  spoofLocationDelhi: boolean;
  setSpoofLocationDelhi: (value: boolean) => void;
  newUnrecognizedDevice: boolean;
  setNewUnrecognizedDevice: (value: boolean) => void;

  // Current payment flow
  currentPayment: InitiatePaymentResponse | null;
  setCurrentPayment: (payment: InitiatePaymentResponse | null) => void;

  // Polling
  isPolling: boolean;
  setIsPolling: (value: boolean) => void;
  pollingOrderId: string | null;
  setPollingOrderId: (id: string | null) => void;

  // Guard: Blocked VPAs & AI Training Feedback
  blockedVpas: BlockedVpa[];
  addBlockedVpa: (vpa: BlockedVpa) => void;
  feedbackList: FraudFeedbackEntry[];
  addFeedback: (entry: FraudFeedbackEntry) => void;

  // Cross-device Auth Sessions
  authSessions: AuthSession[];
  setAuthSessions: (sessions: AuthSession[]) => void;
  currentAuthSession: AuthSession | null;
  setCurrentAuthSession: (session: AuthSession | null) => void;
  unreadAuthAlerts: AuthAlert[];
  setUnreadAuthAlerts: (alerts: AuthAlert[]) => void;
  flaggedLoginEvents: FlaggedLoginEvent[];
  setFlaggedLoginEvents: (events: FlaggedLoginEvent[]) => void;

  // Reset
  resetDemoState: () => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      wallet: INITIAL_WALLET,
      setWallet: (wallet) => set({ wallet, devices: wallet.devices ?? INITIAL_DEVICES }),
      debitWallet: (amount) =>
        set((state) => ({
          wallet: {
            ...state.wallet,
            user: {
              ...state.wallet.user,
              wallet_balance: Math.max(0, Number((state.wallet.user.wallet_balance - amount).toFixed(2))),
            },
          },
        })),
      clearMultiAccountWarning: () =>
        set((state) => ({
          wallet: {
            ...state.wallet,
            multi_account_warning: {
              ...state.wallet.multi_account_warning,
              triggered: false,
            },
          },
        })),

      transactions: INITIAL_TRANSACTIONS,
      setTransactions: (transactions) =>
        set((state) => {
          const qrBlocked = state.transactions.filter((t) =>
            t.order_id.startsWith('qr-block-')
          );
          const mergedIds = new Set(transactions.map((t) => t.order_id));
          const uniqueQr = qrBlocked.filter((t) => !mergedIds.has(t.order_id));
          return { transactions: [...uniqueQr, ...transactions] };
        }),
      addTransaction: (transaction) =>
        set((state) => {
          const exists = state.transactions.some((t) => t.order_id === transaction.order_id);
          if (exists) {
            return {
              transactions: state.transactions.map((t) =>
                t.order_id === transaction.order_id ? { ...t, ...transaction } : t
              ),
            };
          }
          return { transactions: [transaction, ...state.transactions] };
        }),
      updateTransaction: (orderId, updates) =>
        set((state) => ({
          transactions: state.transactions.map((t) =>
            t.order_id === orderId ? { ...t, ...updates } : t
          ),
        })),
      setTransactionReview: (paymentId, review) =>
        set((state) => ({
          transactions: state.transactions.map((t) =>
            t.payment_id === paymentId ? { ...t, review } : t
          ),
        })),

      devices: INITIAL_DEVICES,
      setDevices: (devices) => set({ devices }),
      revokeDevice: (deviceId) => {
        api.revokeDevice(deviceId).catch(() => {});
        set((state) => {
          const updatedDevices = state.devices.map((d) =>
            d.id === deviceId ? { ...d, is_revoked: true, is_trusted: false } : d
          );
          const hasActiveUnrecognized = updatedDevices.some((d) => !d.is_trusted && !d.is_revoked);
          return {
            devices: updatedDevices,
            wallet: {
              ...state.wallet,
              devices: updatedDevices,
              multi_account_warning: hasActiveUnrecognized
                ? state.wallet.multi_account_warning
                : { ...state.wallet.multi_account_warning, triggered: false },
            },
          };
        });
      },

      doubleChargesPrevented: 12,
      incrementDoubleChargesPrevented: (by = 1) =>
        set((state) => ({ doubleChargesPrevented: state.doubleChargesPrevented + by })),

      isBalanceRevealed: false,
      toggleBalanceReveal: () =>
        set((state) => ({ isBalanceRevealed: !state.isBalanceRevealed })),

      biometricLock: true,
      setBiometricLock: (value) => set({ biometricLock: value }),

      highAmountDemo: false,
      setHighAmountDemo: (value) => {
        api.setHighAmountDemo(value).catch(() => {});
        set((state) => ({
          highAmountDemo: value,
          wallet: {
            ...state.wallet,
            user: {
              ...state.wallet.user,
              wallet_balance: value ? 45000.0 : 100.0,
            },
          },
        }));
      },
      simulateWeakNetwork: false,
      setSimulateWeakNetwork: (value) => set({ simulateWeakNetwork: value }),
      spoofLocationDelhi: false,
      setSpoofLocationDelhi: (value) => set({ spoofLocationDelhi: value }),
      newUnrecognizedDevice: false,
      setNewUnrecognizedDevice: (value) => set({ newUnrecognizedDevice: value }),

      currentPayment: null,
      setCurrentPayment: (payment) => set({ currentPayment: payment }),

      isPolling: false,
      setIsPolling: (value) => set({ isPolling: value }),
      pollingOrderId: null,
      setPollingOrderId: (id) => set({ pollingOrderId: id }),

      blockedVpas: [],
      addBlockedVpa: (vpa) =>
        set((state) => ({
          blockedVpas: [
            vpa,
            ...state.blockedVpas.filter((b) => b.upi.toLowerCase() !== vpa.upi.toLowerCase()),
          ],
        })),

      feedbackList: [],
      addFeedback: (entry) =>
        set((state) => ({
          feedbackList: [entry, ...state.feedbackList],
        })),

      authSessions: [],
      setAuthSessions: (sessions) => set({ authSessions: sessions }),
      currentAuthSession: null,
      setCurrentAuthSession: (session) => set({ currentAuthSession: session }),
      unreadAuthAlerts: [],
      setUnreadAuthAlerts: (alerts) => set({ unreadAuthAlerts: alerts }),
      flaggedLoginEvents: [],
      setFlaggedLoginEvents: (events) => set({ flaggedLoginEvents: events }),

      resetDemoState: () =>
        set({
          wallet: INITIAL_WALLET,
          transactions: INITIAL_TRANSACTIONS,
          devices: INITIAL_DEVICES,
          doubleChargesPrevented: 12,
          isBalanceRevealed: false,
          highAmountDemo: false,
          simulateWeakNetwork: false,
          spoofLocationDelhi: false,
          newUnrecognizedDevice: false,
          currentPayment: null,
          isPolling: false,
          pollingOrderId: null,
        }),
    }),
    {
      name: 'sentinelpay-storage-v3',
      partialize: (state) => ({
        isBalanceRevealed: state.isBalanceRevealed,
        biometricLock: state.biometricLock,
        blockedVpas: state.blockedVpas,
        feedbackList: state.feedbackList,
      }),
    }
  )
);
