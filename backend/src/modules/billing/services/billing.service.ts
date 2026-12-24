import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { Subscription } from '../entities/subscription.entity';
import { SubscriptionService } from './subscription.service';
import { StripeService } from './stripe.service';
import { UsageService } from './usage.service';
import { WebhookRepository } from '../repositories/webhook.repository';
import { PlanRepository } from '../repositories/plan.repository';
import { AppError } from '../../../shared/errors/app-error';
import { ErrorCodes } from '../../../shared/errors/error-codes';
import { EventType } from '../../../shared/enums';
import { createDomainEvent } from '../../../shared/interfaces/domain-event.interface';
import {
  PLAN_FREE,
  PLAN_PRO,
  PLAN_ENTERPRISE,
  GRACE_PERIOD_DAYS,
} from '../../../shared/constants';

@Injectable()
export class BillingService {
  private readonly logger = new Logger(BillingService.name);

  constructor(
    private readonly subscriptionService: SubscriptionService,
    private readonly stripeService: StripeService,
    private readonly usageService: UsageService,
    private readonly webhookRepository: WebhookRepository,
    private readonly planRepository: PlanRepository,
    private readonly configService: ConfigService,
    private readonly eventEmitter: EventEmitter2,
    private readonly dataSource: DataSource,
  ) {}

  async initializeOrgBilling(
    organizationId: string,
    creatorEmail: string,
    orgName: string,
  ): Promise<void> {
    // Without Stripe there is no customer to create; the first checkout does it later
    if (!this.stripeService.isConfigured) return;

    // Check if billing already exists (idempotent)
    const existing =
      await this.subscriptionService.ensureBillingExists(organizationId);
    if (existing) return;

    const customer = await this.stripeService.createCustomer(
      creatorEmail,
      orgName,
      { organizationId },
    );

    await this.subscriptionService.createFreeSubscription(
      organizationId,
      customer.id,
    );

    await this.usageService.getOrCreateUsage(organizationId);
    // Initialize with 1 member (the creator)
    await this.usageService.incrementMembers(organizationId);

    this.logger.log(
      `Billing initialized for org ${organizationId} (free plan)`,
    );

    this.eventEmitter.emit(
      EventType.SUBSCRIPTION_CREATED,
      createDomainEvent({
        type: EventType.SUBSCRIPTION_CREATED,
        payload: { entityId: organizationId, planId: PLAN_FREE },
        organizationId,
        triggeredBy: 'system',
      }),
    );
  }

  /** Everything the billing page shows, readable by any member. */
  async getOverview(organizationId: string) {
    const [plans, sub, usage] = await Promise.all([
      this.planRepository.findAll(),
      this.subscriptionService.ensureBillingExists(organizationId),
      this.usageService.countForLimits(organizationId),
    ]);

    return {
      enabled: this.stripeService.isConfigured,
      currentPlanId: sub?.planId ?? PLAN_FREE,
      plans: plans
        .sort((a, b) => a.priceMonthly - b.priceMonthly)
        .map(({ id, name, priceMonthly, maxMembers, maxProjects }) => ({
          id,
          name,
          priceMonthly,
          maxMembers,
          maxProjects,
          available: !!this.findPriceId(id),
        })),
      subscription: sub && this.hasPaidSubscription(sub)
        ? {
            status: sub.status,
            currentPeriodEnd: sub.currentPeriodEnd,
            cancelAtPeriodEnd: sub.cancelAtPeriodEnd,
            gracePeriodEndsAt: sub.gracePeriodEndsAt,
          }
        : null,
      usage,
    };
  }

  async createCheckoutSession(
    organizationId: string,
    planId: string,
  ): Promise<{ url: string }> {
    const priceId = this.getPriceId(planId);
    const sub = await this.getOrCreateSubscription(organizationId);

    // A second checkout would start a second subscription and charge twice
    if (this.hasPaidSubscription(sub)) {
      throw new AppError(
        ErrorCodes.ALREADY_SUBSCRIBED,
        'This workspace already has a paid plan. Change it from the billing portal.',
        409,
      );
    }

    const frontendUrl = this.configService.get<string>('billing.frontendUrl');
    const urls = {
      success: `${frontendUrl}/billing?session_id={CHECKOUT_SESSION_ID}`,
      cancel: `${frontendUrl}/billing?checkout=canceled`,
    };

    return this.callStripe(async () => {
      try {
        return await this.stripeService.createCheckoutSession(
          sub.stripeCustomerId,
          priceId,
          urls,
        );
      } catch (error: any) {
        // The customer belongs to other Stripe keys, e.g. test mode before live
        if (error?.code !== 'resource_missing' || error?.param !== 'customer') {
          throw error;
        }
        const customerId = await this.createCustomerFor(organizationId);
        await this.subscriptionService.updateSubscription(organizationId, {
          stripeCustomerId: customerId,
        });
        return this.stripeService.createCheckoutSession(customerId, priceId, urls);
      }
    });
  }

  async createPortalSession(
    organizationId: string,
  ): Promise<{ url: string }> {
    const sub = await this.subscriptionService.getSubscription(organizationId);
    const frontendUrl = this.configService.get<string>('billing.frontendUrl');
    return this.callStripe(() =>
      this.stripeService.createPortalSession(
        sub.stripeCustomerId,
        `${frontendUrl}/billing?portal=return`,
      ),
    );
  }

  /**
   * Read the current state from Stripe when someone returns from it, so the page
   * is right at once and does not depend on the webhook having arrived.
   */
  async syncFromStripe(organizationId: string, sessionId?: string) {
    const sub = await this.subscriptionService.getSubscription(organizationId);

    await this.callStripe(async () => {
      if (sessionId) {
        const session = await this.stripeService.fetchCheckoutSession(sessionId);
        // Only a session of this workspace may change its plan
        if (session.customer === sub.stripeCustomerId && session.status === 'complete') {
          await this.handleCheckoutCompleted(session);
        }
      } else if (sub.stripeSubscriptionId) {
        await this.handleSubscriptionUpdated({
          id: sub.stripeSubscriptionId,
          customer: sub.stripeCustomerId,
        });
      }
    });

    return this.getOverview(organizationId);
  }

  private hasPaidSubscription(sub: Subscription | null): boolean {
    return !!sub?.stripeSubscriptionId && sub.status !== 'canceled';
  }

  /** Workspaces created before Stripe was set up have no billing record yet. */
  private async getOrCreateSubscription(
    organizationId: string,
  ): Promise<Subscription> {
    const existing =
      await this.subscriptionService.ensureBillingExists(organizationId);
    if (existing) return existing;

    const customerId = await this.callStripe(() =>
      this.createCustomerFor(organizationId),
    );
    return this.subscriptionService.createFreeSubscription(
      organizationId,
      customerId,
    );
  }

  private async createCustomerFor(organizationId: string): Promise<string> {
    const [org] = await this.dataSource.query(
      `SELECT o.name, u.email FROM organizations o
       JOIN users u ON u.id = o.created_by WHERE o.id = $1`,
      [organizationId],
    );
    const customer = await this.stripeService.createCustomer(
      org.email,
      org.name,
      { organizationId },
    );
    return customer.id;
  }

  /** Log Stripe's own message, which may name keys or IDs, and return a safe one. */
  private async callStripe<T>(call: () => Promise<T>): Promise<T> {
    try {
      return await call();
    } catch (error: any) {
      if (error instanceof AppError) throw error;
      if (!String(error?.type ?? '').startsWith('Stripe')) throw error;
      this.logger.error(`Stripe request failed: ${error.message}`);
      throw new AppError(
        ErrorCodes.BILLING_PROVIDER_ERROR,
        'The payment service could not complete the request. Nothing was charged.',
        502,
      );
    }
  }

  async handleWebhookEvent(event: any): Promise<void> {
    // Idempotency check
    const alreadyProcessed = await this.webhookRepository.isProcessed(event.id);
    if (alreadyProcessed) {
      this.logger.debug(`Webhook already processed: ${event.id}`);
      return;
    }

    switch (event.type) {
      case 'checkout.session.completed':
        await this.handleCheckoutCompleted(
          event.data.object as any,
        );
        break;
      case 'customer.subscription.updated':
        await this.handleSubscriptionUpdated(
          event.data.object as any,
        );
        break;
      case 'customer.subscription.deleted':
        await this.handleSubscriptionDeleted(
          event.data.object as any,
        );
        break;
      case 'invoice.payment_failed':
        await this.handleInvoiceFailed(
          event.data.object as any,
        );
        break;
      default:
        this.logger.debug(`Unhandled webhook event: ${event.type}`);
    }

    await this.webhookRepository.markProcessed(event.id, event.type);
  }

  /**
   * The plan comes from the subscription's state now, not from the fact that a
   * checkout once finished: a canceled plan's old success link must not revive it.
   */
  private async handleCheckoutCompleted(session: any): Promise<void> {
    // Slower payment methods finish later, then arrive as a subscription update
    if (!session.subscription || session.payment_status === 'unpaid') return;

    await this.handleSubscriptionUpdated({
      id: session.subscription,
      customer: session.customer,
    });
  }

  private async handleSubscriptionUpdated(
    stripeSub: any,
  ): Promise<void> {
    const sub = await this.subscriptionService.getSubscriptionByStripeCustomerId(
      stripeSub.customer as string,
    );
    if (!sub) return;

    // Fetch fresh state from Stripe API — source of truth
    const freshSub = await this.stripeService.fetchSubscription(stripeSub.id);
    const status = this.mapStripeStatus(freshSub.status);
    if (status === 'canceled') return this.handleSubscriptionDeleted(stripeSub);
    // Checkout was started but the first payment has not gone through
    if (status === 'incomplete') return;

    const planId = this.mapStripePriceToplanId(freshSub);

    await this.subscriptionService.updateSubscription(sub.organizationId, {
      stripeSubscriptionId: stripeSub.id,
      planId,
      status,
      gracePeriodEndsAt:
        status === 'past_due'
          ? (sub.gracePeriodEndsAt ?? this.newGracePeriodEnd())
          : null,
      ...this.getBillingPeriod(freshSub),
      // The portal sets cancel_at instead on Stripe's newer billing mode
      cancelAtPeriodEnd: !!(freshSub.cancel_at_period_end || freshSub.cancel_at),
    });

    this.logger.log(`Subscription ${status}: org ${sub.organizationId} → ${planId}`);

    this.eventEmitter.emit(
      EventType.SUBSCRIPTION_UPDATED,
      createDomainEvent({
        type: EventType.SUBSCRIPTION_UPDATED,
        payload: {
          entityId: sub.organizationId,
          planId,
          previousPlanId: sub.planId,
          status,
        },
        organizationId: sub.organizationId,
        triggeredBy: 'stripe',
      }),
    );
  }

  private async handleSubscriptionDeleted(
    stripeSub: any,
  ): Promise<void> {
    const sub = await this.subscriptionService.getSubscriptionByStripeCustomerId(
      stripeSub.customer as string,
    );
    // Ignore an older subscription ending after a new one has started
    if (!sub || sub.stripeSubscriptionId !== stripeSub.id) return;

    await this.subscriptionService.updateSubscription(sub.organizationId, {
      status: 'canceled',
      planId: PLAN_FREE,
      stripeSubscriptionId: null,
      gracePeriodEndsAt: null,
      currentPeriodEnd: null,
      cancelAtPeriodEnd: false,
    });

    this.logger.log(`Subscription canceled: org ${sub.organizationId}`);

    this.eventEmitter.emit(
      EventType.SUBSCRIPTION_CANCELED,
      createDomainEvent({
        type: EventType.SUBSCRIPTION_CANCELED,
        payload: { entityId: sub.organizationId, previousPlanId: sub.planId },
        organizationId: sub.organizationId,
        triggeredBy: 'stripe',
      }),
    );
  }

  private async handleInvoiceFailed(invoice: any): Promise<void> {
    const customerId = invoice.customer as string;
    const sub =
      await this.subscriptionService.getSubscriptionByStripeCustomerId(
        customerId,
      );
    // A declined first payment leaves the workspace on Free
    if (!sub?.stripeSubscriptionId) return;

    // Stripe retries several times; only the first failure starts the clock
    const gracePeriodEndsAt = sub.gracePeriodEndsAt ?? this.newGracePeriodEnd();

    await this.subscriptionService.updateSubscription(sub.organizationId, {
      status: 'past_due',
      gracePeriodEndsAt,
    });

    this.logger.warn(
      `Invoice failed: org ${sub.organizationId}, grace until ${gracePeriodEndsAt.toISOString()}`,
    );

    this.eventEmitter.emit(
      EventType.INVOICE_FAILED,
      createDomainEvent({
        type: EventType.INVOICE_FAILED,
        payload: {
          entityId: sub.organizationId,
          invoiceId: invoice.id,
          gracePeriodEndsAt: gracePeriodEndsAt.toISOString(),
        },
        organizationId: sub.organizationId,
        triggeredBy: 'stripe',
      }),
    );
  }

  private newGracePeriodEnd(): Date {
    const end = new Date();
    end.setDate(end.getDate() + GRACE_PERIOD_DAYS);
    return end;
  }

  private findPriceId(planId: string): string | undefined {
    const map: Record<string, string> = {
      [PLAN_PRO]: 'billing.stripePriceIdPro',
      [PLAN_ENTERPRISE]: 'billing.stripePriceIdEnterprise',
    };
    return map[planId] && this.configService.get<string>(map[planId], '');
  }

  private getPriceId(planId: string): string {
    const priceId = this.stripeService.isConfigured && this.findPriceId(planId);
    if (!priceId) {
      throw new AppError(
        ErrorCodes.BILLING_NOT_CONFIGURED,
        'Payments are not set up for this plan yet',
        503,
      );
    }
    return priceId;
  }

  private mapStripePriceToplanId(sub: any): string {
    const priceId = sub.items?.data?.[0]?.price?.id;
    const proPriceId = this.configService.get<string>('billing.stripePriceIdPro');
    const entPriceId = this.configService.get<string>('billing.stripePriceIdEnterprise');

    if (priceId === proPriceId) return PLAN_PRO;
    if (priceId === entPriceId) return PLAN_ENTERPRISE;
    return PLAN_FREE;
  }

  /** Since Stripe API 2025-03-31 the period is on each item, not the subscription. */
  private getBillingPeriod(sub: any): {
    currentPeriodStart?: Date;
    currentPeriodEnd?: Date;
  } {
    const source = sub.items?.data?.[0]?.current_period_end
      ? sub.items.data[0]
      : sub;
    if (!source.current_period_start || !source.current_period_end) return {};
    return {
      currentPeriodStart: new Date(source.current_period_start * 1000),
      currentPeriodEnd: new Date(source.current_period_end * 1000),
    };
  }

  private mapStripeStatus(
    status: string,
  ): 'active' | 'trialing' | 'past_due' | 'incomplete' | 'unpaid' | 'canceled' {
    const map: Record<string, any> = {
      active: 'active',
      trialing: 'trialing',
      past_due: 'past_due',
      incomplete: 'incomplete',
      unpaid: 'unpaid',
      canceled: 'canceled',
      incomplete_expired: 'canceled',
      paused: 'canceled',
    };
    return map[status] ?? 'active';
  }
}
