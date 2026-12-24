import { apiClient } from './client';
import { normalizeError } from './errors';
import type { ApiResponse, BillingOverview, PlanId } from '@/types';

export const billingApi = {
  getOverview() {
    return apiClient.get<ApiResponse<BillingOverview>>('/billing/overview')
      .catch(normalizeError);
  },

  createCheckout(planId: PlanId) {
    return apiClient.post<ApiResponse<{ url: string }>>('/billing/checkout-session', { planId })
      .catch(normalizeError);
  },

  openPortal() {
    return apiClient.post<ApiResponse<{ url: string }>>('/billing/portal-session')
      .catch(normalizeError);
  },

  sync(sessionId?: string) {
    return apiClient.post<ApiResponse<BillingOverview>>('/billing/sync', { sessionId })
      .catch(normalizeError);
  },
};
