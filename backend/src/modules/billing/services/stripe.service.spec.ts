import { describe, expect, it } from '@jest/globals';
import { StripeService } from './stripe.service';

describe('StripeService without a secret key', () => {
  const config = { get: (_key: string, fallback: string) => fallback };

  it('starts, but refuses billing calls and webhooks', async () => {
    const service = new StripeService(config as never);
    await expect(service.fetchSubscription('sub_1')).rejects.toThrow(
      'Stripe is not configured',
    );
    expect(() =>
      service.constructWebhookEvent(Buffer.from('{}'), 'sig'),
    ).toThrow('Stripe is not configured');
  });
});
