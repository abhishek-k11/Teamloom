import { describe, expect, it, jest } from '@jest/globals';
import { InvitesService } from './invites.service';
import { MembershipsService } from './memberships.service';

const ctx = { userId: 'admin1', organizationId: 'org1' } as never;

describe('Workspace members', () => {
  it('does not let an admin remove themselves', async () => {
    const transaction = jest.fn();
    const service = new MembershipsService(
      {} as never,
      { transaction } as never,
      {} as never,
    );

    await expect(service.removeMember(ctx, 'admin1')).rejects.toMatchObject({
      code: 'CANNOT_REMOVE_SELF',
    });
    expect(transaction).not.toHaveBeenCalled();
  });

  it('refuses to invite someone who is already a member', async () => {
    const create = jest.fn();
    const service = new InvitesService(
      { create, findActiveByEmailAndOrg: async () => null } as never,
      { getMembership: async () => ({ id: 'm1' }) } as never,
      {} as never,
      { findByEmail: async () => ({ id: 'u2' }) } as never,
      {} as never,
      {} as never,
      {} as never,
    );

    await expect(
      service.createInvite(ctx, { email: 'Member@Example.com ' } as never),
    ).rejects.toMatchObject({ code: 'ALREADY_MEMBER' });
    expect(create).not.toHaveBeenCalled();
  });
});
