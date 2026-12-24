import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { DataSource } from 'typeorm';
import { MembershipsRepository } from '../repositories/memberships.repository';
import { Membership } from '../entities/membership.entity';
import { AppError } from '../../../shared/errors/app-error';
import { ErrorCodes } from '../../../shared/errors/error-codes';
import { EventType } from '../../../shared/enums';
import { DomainEvent, RequestContext } from '../../../shared/interfaces';

@Injectable()
export class MembershipsService {
  private readonly logger = new Logger(MembershipsService.name);

  constructor(
    private readonly membershipsRepository: MembershipsRepository,
    private readonly dataSource: DataSource,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async createMembership(
    userId: string,
    organizationId: string,
    role: string,
  ): Promise<Membership> {
    const existing = await this.membershipsRepository.findByUserAndOrg(
      userId,
      organizationId,
    );

    if (existing) {
      throw new AppError(
        ErrorCodes.ALREADY_MEMBER,
        'User is already a member of this organization',
        409,
      );
    }

    const membership = await this.membershipsRepository.create({
      userId,
      organizationId,
      role,
    });

    this.logger.log(
      `Membership created: user ${userId} → org ${organizationId} (${role})`,
    );

    return membership;
  }

  async getMembership(
    userId: string,
    organizationId: string,
  ): Promise<Membership | null> {
    return this.membershipsRepository.findByUserAndOrg(
      userId,
      organizationId,
    );
  }

  /**
   * Takes someone out of the workspace. Their work stays; tasks assigned to them
   * become unassigned. Admins cannot remove themselves, so one always remains.
   */
  async removeMember(ctx: RequestContext, userId: string): Promise<void> {
    const organizationId = ctx.organizationId!;

    if (userId === ctx.userId) {
      throw new AppError(
        ErrorCodes.CANNOT_REMOVE_SELF,
        'You cannot remove yourself from the organization',
        400,
      );
    }

    const membership = await this.dataSource.transaction(async (manager) => {
      // One removal at a time, or two admins could remove each other
      await manager.query(
        'SELECT 1 FROM organizations WHERE id = $1 FOR UPDATE',
        [organizationId],
      );
      const actor = await manager.findOneBy(Membership, {
        userId: ctx.userId,
        organizationId,
      });
      const target = await manager.findOne(Membership, {
        where: { userId, organizationId },
        relations: ['user'],
      });
      if (!actor) {
        throw new AppError(
          ErrorCodes.NOT_A_MEMBER,
          'Not a member of this organization',
          403,
        );
      }
      if (!target) {
        throw new AppError(
          ErrorCodes.NOT_A_MEMBER,
          'This person is not a member of this organization',
          404,
        );
      }

      await manager.delete(Membership, { userId, organizationId });
      await manager.query(
        'UPDATE tasks SET assigned_to = NULL WHERE organization_id = $1 AND assigned_to = $2',
        [organizationId, userId],
      );
      // Open one of their other workspaces next time, if they have any
      await manager.query(
        `UPDATE users SET current_organization_id =
           (SELECT organization_id FROM memberships WHERE user_id = $1 ORDER BY created_at LIMIT 1)
         WHERE id = $1 AND current_organization_id = $2`,
        [userId, organizationId],
      );
      return target;
    });

    this.logger.log(
      `Membership removed: user ${userId} from org ${organizationId} by ${ctx.userId}`,
    );

    await this.eventEmitter.emitAsync(EventType.MEMBER_REMOVED, {
      type: EventType.MEMBER_REMOVED,
      payload: {
        entityId: membership.id,
        userId,
        name: `${membership.user.firstName} ${membership.user.lastName}`,
      },
      occurredAt: new Date(),
      organizationId,
      triggeredBy: ctx.userId,
    } satisfies DomainEvent);
  }

  async listUserMemberships(userId: string): Promise<Membership[]> {
    return this.membershipsRepository.findByUserId(userId);
  }

  async listOrgMembers(organizationId: string): Promise<Membership[]> {
    return this.membershipsRepository.findByOrgId(organizationId);
  }
}
