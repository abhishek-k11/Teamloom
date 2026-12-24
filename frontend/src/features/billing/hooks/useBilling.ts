'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { billingApi } from '@/lib/api/billing.api';
import { useOrgWorkspaceContext } from '@/features/organizations/hooks/useOrgWorkspaceContext';
import type { PlanId } from '@/types';

export const billingKeys = {
  all: ['billing'] as const,
  overview: (orgId: string | null) => ['billing', orgId] as const,
};

export function useBillingOverview() {
  const { hasValidOrgContext, currentOrganizationId } = useOrgWorkspaceContext();

  return useQuery({
    queryKey: billingKeys.overview(currentOrganizationId),
    queryFn: () => billingApi.getOverview().then((r) => r.data.data!),
    enabled: hasValidOrgContext,
  });
}

/** Both send the browser to a page hosted by Stripe; card details never reach this app. */
export function useStartCheckout() {
  return useMutation({
    mutationFn: (planId: PlanId) => billingApi.createCheckout(planId),
    onSuccess: (res) => window.location.assign(res.data.data!.url),
  });
}

export function useOpenBillingPortal() {
  return useMutation({
    mutationFn: () => billingApi.openPortal(),
    onSuccess: (res) => window.location.assign(res.data.data!.url),
  });
}

export function useSyncBilling() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (sessionId?: string) => billingApi.sync(sessionId).then((r) => r.data.data!),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: billingKeys.all }),
  });
}
