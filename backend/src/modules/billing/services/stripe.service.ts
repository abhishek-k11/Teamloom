import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Stripe from 'stripe';
import { IBillingProvider } from '../interfaces/billing-provider.interface';
import { AppError } from '../../../shared/errors/app-error';
import { ErrorCodes } from '../../../shared/errors/error-codes';

@Injectable()
export class StripeService implements IBillingProvider {
  private readonly logger = new Logger(StripeService.name);
  private readonly client?: InstanceType<typeof Stripe>;
  private readonly webhookSecret: string;

  constructor(private readonly configService: ConfigService) {
    // Stripe is optional: without a key the app still boots, billing calls fail.
    const secretKey = this.configService.get<string>(
      'billing.stripeSecretKey',
      '',
    );
    if (secretKey) this.client = new Stripe(secretKey);
    this.webhookSecret = this.configService.get<string>(
      'billing.stripeWebhookSecret',
      '',
    );
  }

  private get stripe(): InstanceType<typeof Stripe> {
    if (!this.client) {
      throw new AppError(
        ErrorCodes.BILLING_NOT_CONFIGURED,
        'Stripe is not configured (STRIPE_SECRET_KEY is empty)',
        503,
      );
    }
    return this.client;
  }

  get isConfigured(): boolean {
    return !!this.client;
  }

  async createCustomer(
    email: string,
    name: string,
    metadata: Record<string, string>,
  ): Promise<{ id: string }> {
    const customer = await this.stripe.customers.create({
      email,
      name,
      metadata,
    });
    this.logger.log(`Stripe customer created: ${customer.id}`);
    return { id: customer.id };
  }

  async createCheckoutSession(
    customerId: string,
    priceId: string,
    urls: { success: string; cancel: string },
  ): Promise<{ url: string }> {
    const session = await this.stripe.checkout.sessions.create({
      customer: customerId,
      mode: 'subscription',
      line_items: [{ price: priceId, quantity: 1 }],
      success_url: urls.success,
      cancel_url: urls.cancel,
    });
    return { url: session.url! };
  }

  async createPortalSession(
    customerId: string,
    returnUrl: string,
  ): Promise<{ url: string }> {
    const configuration = this.configService.get<string>(
      'billing.stripePortalConfigurationId',
      '',
    );
    const session = await this.stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: returnUrl,
      ...(configuration ? { configuration } : {}),
    });
    return { url: session.url };
  }

  async fetchCheckoutSession(sessionId: string): Promise<any> {
    return this.stripe.checkout.sessions.retrieve(sessionId);
  }

  constructWebhookEvent(rawBody: Buffer, signature: string): any {
    return this.stripe.webhooks.constructEvent(
      rawBody,
      signature,
      this.webhookSecret,
    );
  }

  async fetchSubscription(subscriptionId: string): Promise<any> {
    return this.stripe.subscriptions.retrieve(subscriptionId);
  }
}
