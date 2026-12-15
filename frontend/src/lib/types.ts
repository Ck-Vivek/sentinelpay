export interface User {
  id: string;
  name: string;
  upi_id: string;
  phone: string;
  wallet_balance: number;
  avg_spend: number;
  last_city: string;
  trust_score: number;
}

export interface UserDevice {
  id: string;
  device_fp: string;
  device_label: string;
  ip_address: string;
  city: string;
  is_trusted: boolean;
  is_revoked: boolean;
  last_seen_at: string;
  accounts_on_device: number;
}

export interface LinkedBank {
  bank_name: string;
  masked_account: string;
  primary: boolean;
}

export interface MultiAccountWarning {
  device_fp: string;
  accounts_count: number;
  triggered: boolean;
  message: string;
}

export interface WalletResponse {
  user: User;
  multi_account_warning: MultiAccountWarning;
  linked_banks: LinkedBank[];
  devices: UserDevice[];
}

export interface Transaction {
  order_id: string;
  payment_id: string | null;
  recipient_upi: string;
  recipient_name: string;
  category: string;
  amount: number;
  status: string;
  idempotency_key: string;
  decision: string;
  risk_score: number;
  risk_reasons: string[];
  device_fp: string;
  ip_address: string;
  city: string;
  latency_ms: number;
  created_at: string;
  review: AnalystReview | null;
}

export interface AnalystReview {
  review_id: string;
  payment_id: string;
  verdict: 'CONFIRM_FRAUD' | 'MARK_SAFE';
  reviewer_name: string;
  reviewed_at: string;
}

export interface TransactionsResponse {
  transactions: Transaction[];
  count: number;
}

export interface InitiatePaymentRequest {
  recipient_upi: string;
  recipient_name: string;
  category: string;
  amount: number;
  idempotency_key: string;
  device_fp: string;
  city: string;
  ip_address: string;
  simulate_weak_network: boolean;
  spoof_location_delhi: boolean;
  new_unrecognized_device: boolean;
}

export interface InitiatePaymentResponse {
  order_id: string;
  payment_id: string;
  recipient_upi: string;
  recipient_name: string;
  category: string;
  amount: number;
  status: string;
  idempotency_key: string;
  decision: string;
  risk_score: number;
  risk_reasons: string[];
  device_fp: string;
  ip_address: string;
  city: string;
  latency_ms: number;
  created_at: string;
  wallet_balance: number;
  features: Record<string, number>;
  weak_network_timeout: boolean;
  idempotent_replay: boolean;
}

export interface PaymentStatusResponse extends InitiatePaymentResponse {}

export interface VerifyPinRequest {
  pin: string;
}

export interface VerifyPinResponse extends InitiatePaymentResponse {
  pin_verified: boolean;
}

export interface AnalystReviewRequest {
  payment_id: string;
  verdict: 'CONFIRM_FRAUD' | 'MARK_SAFE';
  reviewer_name: string;
}

export interface AnalystReviewResponse {
  review_id: string;
  payment_id: string;
  verdict: string;
  reviewer_name: string;
  reviewed_at: string;
}

export interface DashboardKPIs {
  total_volume: number;
  fraud_blocked: number;
  double_charges_prevented: number;
  avg_ai_latency_ms: number;
}

export interface DashboardOverview {
  kpis: DashboardKPIs;
  transactions: Transaction[];
}

export interface StressTestResponse {
  total_requests: number;
  duration_ms: number;
  unprotected_baseline: {
    successful_charges: number;
    double_charges: number;
  };
  sentinelpay_protected: {
    successful_charges: number;
    double_charges: number;
    duplicate_taps_blocked: number;
  };
}

export interface HealthResponse {
  status: string;
  service: string;
  sqlite_fallback: boolean;
  redis_fallback: boolean;
}

export interface BlockedVpa {
  upi: string;
  name: string;
  reason: string;
  blocked_at: string;
  source: 'QR_SCAN' | 'AI_ENGINE';
}

export interface FraudFeedbackEntry {
  id: string;
  suspect_identifier: string;
  category: string;
  notes: string;
  created_at: string;
}

export interface AuthSession {
  session_id: string;
  session_token: string;
  user_email: string;
  device_id: string;
  device_name: string;
  city: string;
  is_primary: boolean;
  is_unofficial: boolean;
  status: 'ACTIVE' | 'UNRECOGNIZED' | 'REVOKED' | string;
  flag_reason: string;
  created_at: string | null;
  last_seen_at: string | null;
  revoked_at: string | null;
}

export interface AuthAlert {
  session_id: string;
  device_id: string;
  device_name: string;
  city: string;
  message: string;
  created_at: string | null;
}

export interface FlaggedLoginEvent {
  id: string;
  session_id: string;
  category: string;
  device_id: string;
  device_name: string;
  city: string;
  status: string;
  is_revoked: boolean;
  reason: string;
  created_at: string | null;
}

export interface AuthSessionsResponse {
  sessions: AuthSession[];
  current_session: AuthSession | null;
  current_status: 'ACTIVE' | 'REVOKED' | 'NOT_FOUND' | string;
  unread_alerts: AuthAlert[];
  flagged_login_events: FlaggedLoginEvent[];
}

export interface AuthLoginResponse extends AuthSession {
  user: {
    name: string;
    email: string;
    phone: string;
    upi_id: string;
  };
}