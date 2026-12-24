import { describe, expect, it, jest } from '@jest/globals';
import { BillingService } from './billing.service';

const start = 1798000000;
const end = start + 30 * 24 * 60 * 60;

function setup(options: { sub?: object | null; status?: string } = {}) {
  const sub =
    options.sub === null
      ? null
      : {
          organizationId: 'org1',
          planId: 'free',
          status: 'active',
          stripeCustomerId: 'cus_1',
          stripeSubscriptionId: null,
          gracePeriodEndsAt: null,
          ...options.sub,
        };
  const updateSubscription =
    jest.fn<(orgId: string, data: object) => Promise<void>>();
  const createFreeSubscription = jest.fn(
    async (_orgId: string, stripeCustomerId: string) => ({
      stripeCustomerId,
      stripeSubscriptionId: null,
    }),
  );
  const createCheckoutSession = jest.fn(
    async (_customer: string, _price: string, _urls: object) => ({
      url: 'https://stripe',
    }),
  );

  const service = new BillingService(
    {
      ensureBillingExists: async () => sub,
      getSubscription: async () => sub,
      getSubscriptionByStripeCustomerId: async () => sub,
      updateSubscription,
      createFreeSubscription,
    } as never,
    {
      isConfigured: true,
      createCustomer: async () => ({ id: 'cus_new' }),
      createCheckoutSession,
      fetchCheckoutSession: async (id: string) => ({
        customer: id === 'cs_other' ? 'cus_2' : 'cus_1',
        status: 'complete',
        payment_status: 'paid',
        subscription: 'sub_1',
      }),
      fetchSubscription: async () => ({
        status: options.status ?? 'active',
        items: {
          data: [
            {
              price: { id: 'price_pro' },
              current_period_start: start,
              current_period_end: end,
            },
          ],
        },
      }),
    } as never,
    { countForLimits: async () => ({ projects: 0, members: 1, pendingInvites: 0 }) } as never,
    { isProcessed: async () => false, markProcessed: async () => {} } as never,
    { findAll: async () => [] } as never,
    {
      get: (key: string) =>
        key === 'billing.stripePriceIdPro' ? 'price_pro' : 'price_ent',
    } as never,
    { emit: jest.fn() } as never,
    { query: async () => [{ name: 'Org', email: 'a@example.com' }] } as never,
  );
  return { service, updateSubscription, createFreeSubscription, createCheckoutSession };
}

describe('BillingService', () => {
  it('upgrades the plan using the period Stripe puts on each item', async () => {
    const { service, updateSubscription } = setup();

    await service.handleWebhookEvent({
      id: 'evt_1',
      type: 'checkout.session.completed',
      data: { object: { customer: 'cus_1', subscription: 'sub_1' } },
    });

    expect(updateSubscription).toHaveBeenCalledWith(
      'org1',
      expect.objectContaining({
        planId: 'pro',
        status: 'active',
        currentPeriodStart: new Date(start * 1000),
        currentPeriodEnd: new Date(end * 1000),
      }),
    );
  });

  it('refuses a second checkout while a paid plan is running', async () => {
    const { service, createCheckoutSession } = setup({
      sub: { planId: 'pro', stripeSubscriptionId: 'sub_1' },
    });

    await expect(
      service.createCheckoutSession('org1', 'enterprise'),
    ).rejects.toMatchObject({ code: 'ALREADY_SUBSCRIBED' });
    expect(createCheckoutSession).not.toHaveBeenCalled();
  });

  it('starts billing for a workspace that predates Stripe', async () => {
    const { service, createFreeSubscription, createCheckoutSession } = setup({
      sub: null,
    });

    await service.createCheckoutSession('org1', 'pro');

    expect(createFreeSubscription).toHaveBeenCalledWith('org1', 'cus_new');
    expect(createCheckoutSession).toHaveBeenCalledWith(
      'cus_new',
      'price_pro',
      expect.anything(),
    );
  });

  it('upgrades from the success page without waiting for a webhook', async () => {
    const { service, updateSubscription } = setup();
    await service.syncFromStripe('org1', 'cs_1');
    expect(updateSubscription).toHaveBeenCalledWith(
      'org1',
      expect.objectContaining({ planId: 'pro', stripeSubscriptionId: 'sub_1' }),
    );
  });

  it("ignores another workspace's checkout session", async () => {
    const { service, updateSubscription } = setup();
    await service.syncFromStripe('org1', 'cs_other');
    expect(updateSubscription).not.toHaveBeenCalled();
  });

  it('does not revive a canceled plan from its old success link', async () => {
    const { service, updateSubscription } = setup({ status: 'canceled' });
    await service.syncFromStripe('org1', 'cs_1');
    expect(updateSubscription).not.toHaveBeenCalled();
  });
});
