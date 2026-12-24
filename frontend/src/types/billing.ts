export type PlanId = 'free' | 'pro' | 'enterprise';

export interface BillingPlan {
  id: PlanId;
  name: string;
  /** Cents per month */
  priceMonthly: number;
  maxMembers: number;
  maxProjects: number;
  available: boolean;
}

export interface BillingOverview {
  /** False when the server has no Stripe keys; nothing can be bought or limited then. */
  enabled: boolean;
  currentPlanId: PlanId;
  plans: BillingPlan[];
  subscription: {
    status: 'active' | 'trialing' | 'past_due' | 'incomplete' | 'unpaid' | 'canceled';
    currentPeriodEnd: string | null;
    cancelAtPeriodEnd: boolean;
    gracePeriodEndsAt: string | null;
  } | null;
  usage: { projects: number; members: number; pendingInvites: number };
}
