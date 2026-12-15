import axios, { AxiosInstance } from 'axios';
import type {
  WalletResponse,
  TransactionsResponse,
  InitiatePaymentRequest,
  InitiatePaymentResponse,
  PaymentStatusResponse,
  VerifyPinRequest,
  VerifyPinResponse,
  DashboardOverview,
  AnalystReviewRequest,
  AnalystReviewResponse,
  StressTestResponse,
  HealthResponse,
  AuthLoginResponse,
  AuthSessionsResponse,
} from './types';

const API_BASE = '/api/backend';

class ApiClient {
  private client: AxiosInstance;

  constructor() {
    this.client = axios.create({
      baseURL: API_BASE,
      timeout: 4000,
      headers: {
        'Content-Type': 'application/json',
      },
    });
  }

  async health(): Promise<HealthResponse> {
    const { data } = await this.client.get('/health');
    return data;
  }

  async resetDemo(): Promise<unknown> {
    const { data } = await this.client.post('/demo/reset');
    return data;
  }

  async setHighAmountDemo(enabled: boolean): Promise<{ enabled: boolean; wallet_balance: number }> {
    const { data } = await this.client.post('/demo/high-amount', { enabled });
    return data;
  }

  async getWallet(): Promise<WalletResponse> {
    const { data } = await this.client.get('/wallet');
    return data;
  }

  async getDevices(): Promise<{ devices: unknown[] }> {
    const { data } = await this.client.get('/devices');
    return data;
  }

  async revokeDevice(deviceId: string): Promise<unknown> {
    const { data } = await this.client.post(`/devices/${deviceId}/revoke`);
    return data;
  }

  async registerDevice(payload: {
    device_fp: string;
    device_label: string;
    city?: string;
    ip_address?: string;
  }): Promise<{ device: unknown }> {
    const { data } = await this.client.post('/devices/register', payload);
    return data;
  }

  async revokeDeviceByFp(deviceFp: string): Promise<unknown> {
    const { data } = await this.client.post('/devices/revoke-by-fp', { device_fp: deviceFp });
    return data;
  }

  async getTransactions(status?: string, q?: string): Promise<TransactionsResponse> {
    const params = new URLSearchParams();
    if (status) params.append('status', status);
    if (q) params.append('q', q);
    const { data } = await this.client.get(`/transactions?${params.toString()}`);
    return data;
  }

  async initiatePayment(request: InitiatePaymentRequest): Promise<InitiatePaymentResponse> {
    const { data } = await this.client.post('/payments/initiate', request);
    return data;
  }

  async getPaymentStatus(orderId: string): Promise<PaymentStatusResponse> {
    const { data } = await this.client.get(`/payments/${orderId}/status`);
    return data;
  }

  async verifyPin(orderId: string, request: VerifyPinRequest): Promise<VerifyPinResponse> {
    const { data } = await this.client.post(`/payments/${orderId}/verify-pin`, request);
    return data;
  }

  async getDashboardOverview(): Promise<DashboardOverview> {
    const { data } = await this.client.get('/dashboard/overview');
    return data;
  }

  async createAnalystReview(request: AnalystReviewRequest): Promise<AnalystReviewResponse> {
    const { data } = await this.client.post('/reviews', request);
    return data;
  }

  async runStressTest(): Promise<StressTestResponse> {
    const { data } = await this.client.post('/resilience/stress-test', {}, { timeout: 15000 });
    return data;
  }

  async submitFeedback(payload: {
    suspect_identifier: string;
    category: string;
    notes: string;
  }): Promise<{ message: string; entry: unknown }> {
    const { data } = await this.client.post('/feedback', payload);
    return data;
  }

  async getFeedback(): Promise<{ feedback: unknown[]; count: number }> {
    const { data } = await this.client.get('/feedback');
    return data;
  }

  async authLogin(payload: {
    email: string;
    password: string;
    device_id: string;
    device_name: string;
    user_agent?: string;
    city?: string;
  }): Promise<AuthLoginResponse> {
    const { data } = await this.client.post('/auth/login', payload, { timeout: 12000 });
    return data;
  }

  async getAuthSessions(sessionToken?: string | null): Promise<AuthSessionsResponse> {
    const params = sessionToken ? `?session_token=${encodeURIComponent(sessionToken)}` : '';
    const { data } = await this.client.get(`/auth/sessions${params}`);
    return data;
  }

  async revokeAuthSession(sessionId: string): Promise<{ message: string; session: unknown }> {
    const { data } = await this.client.post('/auth/revoke', { session_id: sessionId });
    return data;
  }

  async resetAuthDemo(): Promise<{ message: string; cleared: number }> {
    const { data } = await this.client.post('/auth/reset-demo');
    return data;
  }
}

export const api = new ApiClient();
