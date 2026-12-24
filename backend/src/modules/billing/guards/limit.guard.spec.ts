import { describe, expect, it } from '@jest/globals';
import { LimitGuard } from './limit.guard';

function guardFor(metric: string, usage: object, isConfigured = true) {
  let first = true;
  const guard = new LimitGuard(
    { getAllAndOverride: () => (first ? ((first = false), false) : metric) } as never,
    {
      getEntitlements: async () => ({ isActive: true, maxProjects: 3, maxMembers: 5 }),
    } as never,
    { countForLimits: async () => usage } as never,
    { isConfigured } as never,
  );
  const context = {
    getHandler: () => null,
    getClass: () => null,
    switchToHttp: () => ({
      getRequest: () => ({ user: { organizationId: 'org1' } }),
    }),
  };
  return guard.canActivate(context as never);
}

describe('LimitGuard', () => {
  it('allows up to the limit and blocks past it', async () => {
    await expect(guardFor('projects', { projects: 2 })).resolves.toBe(true);
    await expect(guardFor('projects', { projects: 3 })).rejects.toMatchObject({
      code: 'PLAN_LIMIT_EXCEEDED',
    });
  });

  it('counts pending invites as members', async () => {
    await expect(
      guardFor('members', { members: 3, pendingInvites: 2 }),
    ).rejects.toMatchObject({ code: 'PLAN_LIMIT_EXCEEDED' });
  });

  it('limits nothing while payments are off', async () => {
    await expect(guardFor('projects', { projects: 9 }, false)).resolves.toBe(true);
  });
});
