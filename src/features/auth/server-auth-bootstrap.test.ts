import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getClaims: vi.fn(),
  rpc: vi.fn(),
  get: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({ cookies: async () => ({ get: mocks.get }) }));
vi.mock('@lib/supabase/server-client', () => ({
  createServerSupabaseClient: async () => ({ auth: { getClaims: mocks.getClaims }, rpc: mocks.rpc }),
}));

describe('server auth bootstrap', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    mocks.getClaims.mockResolvedValue({ data: { claims: { sub: 'user-1', email: 'admin@ss-lotus.local' } }, error: null });
    mocks.get.mockReturnValue(undefined);
    mocks.rpc.mockResolvedValue({
      data: { isAdmin: true, pagodas: [{ id: 'pagoda-1', slug: 'one', name: 'One' }] },
      error: null,
    });
  });

  it('returns only the verified user access needed to hydrate the dashboard', async () => {
    const { loadServerAuthBootstrap } = await import('./server-auth-bootstrap');
    await expect(loadServerAuthBootstrap()).resolves.toEqual({
      kind: 'ready', userId: 'user-1', username: 'admin',
      pagodas: [{ id: 'pagoda-1', slug: 'one', name: 'One' }],
      activePagoda: { id: 'pagoda-1', slug: 'one', name: 'One' },
      isLibraryAdmin: true,
    });
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
    expect(mocks.rpc).toHaveBeenCalledWith('get_auth_bootstrap');
  });

  it('reports a locked account instead of an empty dashboard', async () => {
    mocks.rpc.mockResolvedValue({ data: { isAdmin: false, locked: true, pagodas: [] }, error: null });
    const { loadServerAuthBootstrap } = await import('./server-auth-bootstrap');
    await expect(loadServerAuthBootstrap()).resolves.toEqual({ kind: 'locked' });
  });

  it('marks a pagoda member who is not a platform admin', async () => {
    mocks.rpc.mockResolvedValue({
      data: { isAdmin: false, pagodas: [{ id: 'pagoda-1', slug: 'one', name: 'One' }] },
      error: null,
    });
    const { loadServerAuthBootstrap } = await import('./server-auth-bootstrap');
    await expect(loadServerAuthBootstrap()).resolves.toMatchObject({ kind: 'ready', isLibraryAdmin: false });
  });

  it('does not manufacture access when membership is empty', async () => {
    mocks.rpc.mockResolvedValue({ data: { isAdmin: false, pagodas: [] }, error: null });
    const { loadServerAuthBootstrap } = await import('./server-auth-bootstrap');
    await expect(loadServerAuthBootstrap()).resolves.toEqual({ kind: 'empty-access' });
  });

  it('treats a permission failure as empty access and an auth failure as logged out', async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { code: '42501', message: 'denied' } });
    let mod = await import('./server-auth-bootstrap');
    await expect(mod.loadServerAuthBootstrap()).resolves.toEqual({ kind: 'empty-access' });

    vi.resetModules();
    mocks.rpc.mockResolvedValue({ data: null, error: { code: 'PGRST301', status: 401, message: 'jwt expired' } });
    mod = await import('./server-auth-bootstrap');
    await expect(mod.loadServerAuthBootstrap()).resolves.toEqual({ kind: 'unauthenticated' });
  });

  it('does not turn provider unavailability into a logout', async () => {
    mocks.getClaims.mockResolvedValue({ data: { claims: null }, error: new Error('offline') });
    const { loadServerAuthBootstrap } = await import('./server-auth-bootstrap');
    await expect(loadServerAuthBootstrap()).resolves.toEqual({ kind: 'error' });
  });
});
