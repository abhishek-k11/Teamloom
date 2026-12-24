import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { TokenService } from './token.service';

describe('TokenService refresh token reuse', () => {
  const repo = {
    findValidByTokenHash: jest.fn<() => Promise<unknown>>(),
    findByTokenHash: jest.fn<() => Promise<unknown>>(),
    revokeByFamily: jest.fn<(id: string) => Promise<void>>(),
  };
  const service = new TokenService({} as never, {} as never, repo as never);
  const revoked = (msAgo: number) => ({
    userId: 'u1',
    familyId: 'f1',
    revokedAt: new Date(Date.now() - msAgo),
  });

  beforeEach(() => {
    jest.resetAllMocks();
  });

  it('accepts a valid token', async () => {
    repo.findValidByTokenHash.mockResolvedValue({ id: 't1' });
    await expect(service.verifyRefreshToken('x')).resolves.toEqual({ id: 't1' });
    expect(repo.revokeByFamily).not.toHaveBeenCalled();
  });

  it('ends the session when an old token is reused', async () => {
    repo.findValidByTokenHash.mockResolvedValue(null);
    repo.findByTokenHash.mockResolvedValue(revoked(60_000));
    await expect(service.verifyRefreshToken('x')).rejects.toThrow();
    expect(repo.revokeByFamily).toHaveBeenCalledWith('f1');
  });

  it('only rejects a token replaced moments ago (two open tabs)', async () => {
    repo.findValidByTokenHash.mockResolvedValue(null);
    repo.findByTokenHash.mockResolvedValue(revoked(1_000));
    await expect(service.verifyRefreshToken('x')).rejects.toThrow();
    expect(repo.revokeByFamily).not.toHaveBeenCalled();
  });

  it('rejects an unknown token', async () => {
    repo.findValidByTokenHash.mockResolvedValue(null);
    repo.findByTokenHash.mockResolvedValue(null);
    await expect(service.verifyRefreshToken('x')).rejects.toThrow();
    expect(repo.revokeByFamily).not.toHaveBeenCalled();
  });
});
