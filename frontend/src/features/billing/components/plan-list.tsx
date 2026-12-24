import type { BillingOverview, BillingPlan, PlanId } from '@/types';
import { Button } from '@/components/ui/button';

interface PlanListProps {
  overview: BillingOverview;
  isAdmin: boolean;
  pendingPlanId: PlanId | null;
  portalLoading: boolean;
  onUpgrade: (planId: PlanId) => void;
  onManage: () => void;
}

const SUMMARIES: Record<PlanId, string> = {
  free: 'For trying things out',
  pro: 'For a growing team',
  enterprise: 'For many teams together',
};

export function PlanList({
  overview,
  isAdmin,
  pendingPlanId,
  portalLoading,
  onUpgrade,
  onManage,
}: PlanListProps) {
  const { plans, currentPlanId, subscription, enabled } = overview;

  function renderAction(plan: BillingPlan) {
    if (plan.id === currentPlanId) {
      return <p className="py-2 text-center text-sm font-medium text-primary-700">Your plan</p>;
    }
    if (!isAdmin) return null;
    // Stripe's portal changes a running plan with the right credit for unused days
    if (subscription) {
      return (
        <Button variant="secondary" className="w-full" disabled={portalLoading} onClick={onManage}>
          {plan.id === 'free' ? 'Cancel plan' : `Switch to ${plan.name}`}
        </Button>
      );
    }
    if (plan.id === 'free') return null;
    return (
      <Button
        className="w-full"
        variant={plan.id === 'pro' ? 'primary' : 'secondary'}
        loading={pendingPlanId === plan.id}
        disabled={!enabled || !plan.available || pendingPlanId !== null}
        onClick={() => onUpgrade(plan.id)}
      >
        Upgrade to {plan.name}
      </Button>
    );
  }

  return (
    <section aria-labelledby="plans-heading">
      <h2 id="plans-heading" className="text-lg font-semibold text-neutral-900">Plans</h2>
      <p className="mt-1 text-sm text-neutral-500">
        {isAdmin
          ? 'Prices are per workspace, in US dollars. Cancel any time.'
          : 'Prices are per workspace, in US dollars. Ask a workspace admin to change the plan.'}
      </p>
      <ul className="mt-4 divide-y divide-neutral-200/80 overflow-hidden rounded-2xl border border-neutral-200/80 bg-white shadow-xs md:grid md:grid-cols-3 md:divide-x md:divide-y-0">
        {plans.map((plan) => (
          <li
            key={plan.id}
            className={`flex flex-col p-6 ${plan.id === currentPlanId ? 'bg-primary-50/60' : ''}`}
          >
            <h3 className="font-semibold text-neutral-900">{plan.name}</h3>
            <p className="text-sm text-neutral-500">{SUMMARIES[plan.id]}</p>
            <p className="mt-4 text-neutral-900">
              <span className="text-3xl font-bold tracking-tight tabular-nums">
                ${plan.priceMonthly / 100}
              </span>
              <span className="text-sm text-neutral-500"> a month</span>
            </p>
            <p className="mb-6 mt-4 text-sm leading-relaxed text-neutral-700">
              Up to {plan.maxProjects} projects
              <br />
              Up to {plan.maxMembers} members
            </p>
            <div className="mt-auto">{renderAction(plan)}</div>
          </li>
        ))}
      </ul>
    </section>
  );
}
