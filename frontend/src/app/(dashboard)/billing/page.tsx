'use client';

import { Suspense, useEffect, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useToast } from '@/components/toast/toast-provider';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { PageSkeleton } from '@/components/ui/page-skeleton';
import { CurrentPlanCard } from '@/features/billing/components/current-plan-card';
import { PlanList } from '@/features/billing/components/plan-list';
import {
  useBillingOverview,
  useOpenBillingPortal,
  useStartCheckout,
  useSyncBilling,
} from '@/features/billing/hooks/useBilling';
import { useCurrentOrgRole } from '@/features/organizations/hooks/useOrganizations';
import { useOrgWorkspaceContext } from '@/features/organizations/hooks/useOrgWorkspaceContext';
import { getErrorMessage } from '@/lib/utils/error-messages';
import { Role, type PlanId } from '@/types';

function BillingContent() {
  const router = useRouter();
  const params = useSearchParams();
  const toast = useToast();
  const { hasValidOrgContext, orgsLoading } = useOrgWorkspaceContext();
  const isAdmin = useCurrentOrgRole() === Role.ADMIN;
  const { data: overview, isLoading, isError, refetch } = useBillingOverview();
  const checkout = useStartCheckout();
  const portal = useOpenBillingPortal();
  const sync = useSyncBilling();
  const handledReturn = useRef(false);

  const sessionId = params.get('session_id');
  const canceled = params.get('checkout') === 'canceled';
  const fromPortal = params.get('portal') === 'return';

  // Coming back from Stripe: say what happened, then drop it from the address
  useEffect(() => {
    if (!hasValidOrgContext || handledReturn.current) return;
    if (!sessionId && !canceled && !fromPortal) return;
    handledReturn.current = true;
    router.replace('/billing');

    if (canceled) {
      toast.info({ title: 'Checkout canceled', description: 'Your plan has not changed.' });
      return;
    }
    sync.mutateAsync(sessionId ?? undefined).then(
      (result) => {
        if (!sessionId) return;
        const plan = result.plans.find((p) => p.id === result.currentPlanId);
        if (result.subscription) {
          toast.success({ title: `You're on ${plan?.name}`, description: 'The new limits apply now.' });
        } else {
          toast.info({
            title: 'Payment is still processing',
            description: 'Your plan changes as soon as it goes through.',
          });
        }
      },
      (error: Error) =>
        toast.error({ title: "Couldn't refresh your plan", description: getErrorMessage(error) }),
    );
  }, [hasValidOrgContext, sessionId, canceled, fromPortal, router, toast, sync]);

  // The Back button on Stripe's page can restore this one with its buttons still busy
  const { reset: resetCheckout } = checkout;
  const { reset: resetPortal } = portal;
  useEffect(() => {
    function onPageShow(event: PageTransitionEvent) {
      if (!event.persisted) return;
      resetCheckout();
      resetPortal();
    }
    window.addEventListener('pageshow', onPageShow);
    return () => window.removeEventListener('pageshow', onPageShow);
  }, [resetCheckout, resetPortal]);

  function showError(error: Error) {
    toast.error({ title: "Couldn't open Stripe", description: getErrorMessage(error) });
    // Someone else may have changed the plan meanwhile
    void refetch();
  }

  if (orgsLoading || isLoading) return <PageSkeleton variant="detail" />;
  if (!hasValidOrgContext) {
    return (
      <EmptyState
        title="No workspace yet"
        description="Plans belong to a workspace. Create one first."
        action={{ label: 'Create workspace', onClick: () => router.push('/organizations') }}
      />
    );
  }
  if (isError || !overview) return <ErrorState onRetry={refetch} />;

  const planProps = {
    overview,
    isAdmin,
    // Stays busy after success, while the browser is on its way to Stripe
    portalLoading: portal.isPending || portal.isSuccess,
    onManage: () => portal.mutate(undefined, { onError: showError }),
  };
  const pendingPlanId: PlanId | null =
    checkout.isPending || checkout.isSuccess ? (checkout.variables ?? null) : null;

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-neutral-900">Billing</h1>
        <p className="mt-1 text-sm text-neutral-500">Your workspace&apos;s plan and what it includes.</p>
      </header>

      {!overview.enabled && (
        <div className="rounded-xl border border-warning-500/30 bg-warning-50 px-4 py-3 text-sm text-neutral-800">
          <p className="font-semibold">Payments are not set up on this server</p>
          <p className="mt-0.5">
            To turn on upgrades, add Stripe keys to the backend. The README explains how under
            &ldquo;Stripe payments&rdquo;.
          </p>
        </div>
      )}

      <CurrentPlanCard {...planProps} />
      <PlanList
        {...planProps}
        pendingPlanId={pendingPlanId}
        onUpgrade={(planId) => checkout.mutate(planId, { onError: showError })}
      />

      {overview.enabled && isAdmin && (
        <p className="text-sm text-neutral-500">
          Payments are handled by Stripe. Teamloom never sees your card number.
        </p>
      )}
    </div>
  );
}

export default function BillingPage() {
  return (
    <Suspense fallback={<PageSkeleton variant="detail" />}>
      <BillingContent />
    </Suspense>
  );
}
