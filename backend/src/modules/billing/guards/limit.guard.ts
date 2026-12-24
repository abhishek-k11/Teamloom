import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { StripeService } from '../services/stripe.service';
import { SubscriptionService } from '../services/subscription.service';
import { UsageService } from '../services/usage.service';
import { REQUIRE_LIMIT_KEY } from '../decorators/require-limit.decorator';
import { IS_PUBLIC_KEY } from '../../../common/decorators/public.decorator';
import { AppError } from '../../../shared/errors/app-error';
import { ErrorCodes } from '../../../shared/errors/error-codes';
import { Entitlements } from '../interfaces/entitlements.interface';

const metricToEntitlementLimit: Record<string, keyof Entitlements> = {
  projects: 'maxProjects',
  members: 'maxMembers',
};

@Injectable()
export class LimitGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly subscriptionService: SubscriptionService,
    private readonly usageService: UsageService,
    private readonly stripeService: StripeService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const metric = this.reflector.getAllAndOverride<string>(
      REQUIRE_LIMIT_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!metric) return true;

    // Without payments nobody could upgrade, so nothing is limited
    if (!this.stripeService.isConfigured) return true;

    const request = context.switchToHttp().getRequest();
    const orgId = request.user?.organizationId;
    if (!orgId) return true;

    const entitlements = await this.getEntitlements(request, orgId);

    if (!entitlements.isActive) {
      throw new AppError(
        ErrorCodes.SUBSCRIPTION_INACTIVE,
        'Your subscription is not active',
        403,
      );
    }

    const limitKey = metricToEntitlementLimit[metric];
    if (!limitKey) return true;

    const limit = entitlements[limitKey] as number;
    const usage = await this.usageService.countForLimits(orgId);
    const current =
      metric === 'members'
        ? usage.members + usage.pendingInvites
        : usage.projects;

    if (current >= limit) {
      throw new AppError(
        ErrorCodes.PLAN_LIMIT_EXCEEDED,
        `You have reached the ${metric} limit for your plan`,
        403,
        {
          metric,
          limit,
          current,
          upgrade: { recommendedPlan: 'pro' },
        },
      );
    }

    return true;
  }

  private async getEntitlements(
    request: any,
    orgId: string,
  ): Promise<Entitlements> {
    if (request._entitlements) return request._entitlements;

    const entitlements =
      await this.subscriptionService.getEntitlements(orgId);
    request._entitlements = entitlements;
    return entitlements;
  }
}
