import { Injectable, Inject, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { randomUUID } from 'crypto';
import { DataSource } from 'typeorm';
import { DomainEvent } from '../../../shared/interfaces';
import { Role } from '../../../shared/enums';
import { SubscriptionService } from '../services/subscription.service';
import { NotificationsService } from '../../notifications/services/notifications.service';
import { RealtimeService } from '../../realtime/services/realtime.service';
import { IQueueService, QUEUE_SERVICE } from '../../../infrastructure/queue';

@Injectable()
export class SubscriptionListener {
  private readonly logger = new Logger(SubscriptionListener.name);

  constructor(
    private readonly subscriptionService: SubscriptionService,
    private readonly realtimeService: RealtimeService,
    private readonly notificationsService: NotificationsService,
    private readonly dataSource: DataSource,
    @Inject(QUEUE_SERVICE) private readonly queueService: IQueueService,
  ) {}

  @OnEvent('subscription.*')
  async onSubscriptionEvent(event: DomainEvent) {
    if (!event.organizationId) return;

    await this.subscriptionService.invalidateEntitlements(
      event.organizationId,
    );

    this.realtimeService.broadcastToOrg(event.organizationId, event.type, {
      eventId: event.eventId ?? randomUUID(),
      type: event.type,
      version: 1,
      entity: 'subscription',
      entityId: event.payload?.entityId ?? event.organizationId,
      data: event.payload,
      actorId: event.triggeredBy,
      timestamp: event.occurredAt.toISOString(),
      organizationId: event.organizationId,
    });
  }

  @OnEvent('invoice.failed')
  async onInvoiceFailed(event: DomainEvent) {
    const admins: { id: string; email: string; organizationName: string }[] =
      await this.dataSource.query(
        `SELECT u.id, u.email, o.name AS "organizationName"
         FROM memberships m
         JOIN users u ON u.id = m.user_id
         JOIN organizations o ON o.id = m.organization_id
         WHERE m.organization_id = $1 AND m.role = $2`,
        [event.organizationId, Role.ADMIN],
      );

    for (const { id, email, organizationName } of admins) {
      try {
        await this.notificationsService.create({
          userId: id,
          organizationId: event.organizationId,
          type: 'payment_failed',
          title: 'Payment failed',
          message: `The last payment for ${organizationName} failed. Update your card to keep your plan.`,
          entityType: 'billing',
          entityId: event.organizationId,
        });
        await this.queueService.addJob('payment-failed-email', {
          to: email,
          organizationName,
          gracePeriodEndsAt: event.payload.gracePeriodEndsAt,
        });
      } catch (error: any) {
        this.logger.error(
          `Failed to tell admin ${id} about a failed payment: ${error?.message}`,
        );
      }
    }
  }
}
