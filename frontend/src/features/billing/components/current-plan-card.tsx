import type { BillingOverview } from '@/types';
import { formatDate } from '@/lib/utils/dates';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ProgressBar } from '@/components/ui/progress';
import { SettingsSection } from '@/features/settings/components/settings-section';

interface CurrentPlanCardProps {
  overview: BillingOverview;
  isAdmin: boolean;
  portalLoading: boolean;
  onManage: () => void;
}

function describePlan({ enabled, subscription }: BillingOverview): string {
  if (!enabled) return 'Payments are off, so nothing is limited.';
  if (!subscription) return 'No payment needed.';
  const { status, currentPeriodEnd, cancelAtPeriodEnd, gracePeriodEndsAt } = subscription;
  if (status === 'past_due') {
    return gracePeriodEndsAt
      ? `The last payment failed. Update your card by ${formatDate(gracePeriodEndsAt)} to keep this plan.`
      : 'The last payment failed. Update your card to keep this plan.';
  }
  if (status === 'unpaid') return 'Payment failed. Update your card to add projects and people again.';
  if (!currentPeriodEnd) return 'Billed monthly.';
  return cancelAtPeriodEnd
    ? `Canceled. You keep this plan until ${formatDate(currentPeriodEnd)}, then move to Free.`
    : `Renews on ${formatDate(currentPeriodEnd)}.`;
}

export function CurrentPlanCard({ overview, isAdmin, portalLoading, onManage }: CurrentPlanCardProps) {
  const { plans, currentPlanId, subscription, usage, enabled } = overview;
  const plan = plans.find((p) => p.id === currentPlanId);
  if (!plan) return null;

  const needsPayment = subscription?.status === 'past_due' || subscription?.status === 'unpaid';
  const meters = [
    { label: 'Projects', used: usage.projects, max: plan.maxProjects, note: null },
    {
      label: 'Members',
      used: usage.members + usage.pendingInvites,
      max: plan.maxMembers,
      note: usage.pendingInvites
        ? `Includes ${usage.pendingInvites} pending ${usage.pendingInvites === 1 ? 'invite' : 'invites'}`
        : null,
    },
  ];

  return (
    <SettingsSection title="Current plan">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <p className="text-2xl font-bold tracking-tight text-neutral-900">{plan.name}</p>
            {needsPayment && <Badge variant="danger">Payment failed</Badge>}
            {!needsPayment && subscription?.cancelAtPeriodEnd && <Badge variant="warning">Ending</Badge>}
          </div>
          <p className="mt-1 text-sm text-neutral-500">{describePlan(overview)}</p>
        </div>
        {subscription && isAdmin && (
          <Button variant={needsPayment ? 'primary' : 'secondary'} loading={portalLoading} onClick={onManage}>
            {needsPayment ? 'Update card' : 'Manage billing'}
          </Button>
        )}
      </div>

      <dl className="mt-6 grid gap-6 sm:grid-cols-2">
        {meters.map(({ label, used, max, note }) => (
          <div key={label}>
            <div className="flex items-baseline justify-between text-sm">
              <dt className="font-medium text-neutral-700">{label}</dt>
              <dd className="tabular-nums text-neutral-500">{enabled ? `${used} of ${max}` : used}</dd>
            </div>
            {enabled && (
              <ProgressBar
                className="mt-2"
                value={used}
                max={max}
                color={used >= max ? 'danger' : used >= max * 0.8 ? 'warning' : 'primary'}
              />
            )}
            {note && <p className="mt-1.5 text-xs text-neutral-500">{note}</p>}
          </div>
        ))}
      </dl>
    </SettingsSection>
  );
}
