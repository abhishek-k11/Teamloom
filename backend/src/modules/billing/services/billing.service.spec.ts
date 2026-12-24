import { describe, expect, it, jest } from '@jest/globals';
import { BillingService } from './billing.service';

describe('BillingService checkout webhook', () => {
  it('upgrades the plan using the period Stripe puts on each item', async () => {
    const start = 1798000000;
    const end = start + 30 * 24 * 60 * 60;
    const updateSubscription =
      jest.fn<(orgId: string, data: object) => Promise<void>>();
    const service = new BillingService(
      {
        getSubscriptionByStripeCustomerId: async () => ({
          organizationId: 'org1',
          planId: 'free',
        }),
        updateSubscription,
      } as never,
      {
        fetchSubscription: async () => ({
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
      {} as never,
      { isProcessed: async () => false, markProcessed: async () => {} } as never,
      {} as never,
      {
        get: (key: string) =>
          key === 'billing.stripePriceIdPro' ? 'price_pro' : 'price_ent',
      } as never,
      { emit: jest.fn() } as never,
    );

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
});
