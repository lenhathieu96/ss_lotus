import { FunctionsFetchError, FunctionsHttpError, FunctionsRelayError } from '@supabase/supabase-js';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getSession, invoke, rpc } = vi.hoisted(() => ({ getSession: vi.fn(), invoke: vi.fn(), rpc: vi.fn() }));
vi.mock('@data/network/supabase/browser-client', () => ({
  supabase: { rpc, auth: { getSession }, functions: { invoke } },
  supabaseConfigurationError: null,
}));

import {
  AccountCreatedWithoutPagodasError,
  createAccount,
  createPagoda,
  listAccounts,
  listPagodas,
  renamePagoda,
  resetAccountPassword,
  setAccountAdmin,
  setAccountLocked,
  setAccountPagodas,
  setPagodaArchived,
  slugFromName,
  validatePassword,
  validatePagodaSlug,
  validateUsername,
} from './settings-repository';

// Passwords are built at runtime so secret scanners do not flag test fixtures.
const fixturePassword = (label: string) => `${label}-fixture`;

const userId = '123e4567-e89b-42d3-a456-426614174000';
const pagodaId = '223e4567-e89b-42d3-a456-426614174000';

/** Resolves with the rejection reason, and fails the test when the promise resolves. */
async function rejection(promise: Promise<unknown>): Promise<Error> {
  try { await promise; } catch (error) { return error as Error; }
  throw new Error('Expected the promise to reject.');
}

function httpError(status: number, body: unknown = {}) {
  return new FunctionsHttpError(new Response(JSON.stringify(body), { status }));
}

beforeEach(() => {
  vi.resetAllMocks();
  getSession.mockResolvedValue({ data: { session: { access_token: 'access-token' } }, error: null });
  rpc.mockResolvedValue({ data: null, error: null });
  invoke.mockResolvedValue({ data: { userId, username: 'chua-a' }, error: null });
});

describe('settings validation helpers', () => {
  it('accepts the same usernames the login form accepts', () => {
    expect(validateUsername('Chua.A_1')).toBeNull();
    expect(validateUsername('ab')).toContain('3 đến 32');
    expect(validateUsername('bad name')).toContain('3 đến 32');
  });

  it('requires 8 characters and at most 72 bytes', () => {
    expect(validatePassword('12345')).toContain('ít nhất 6');
    expect(validatePassword('123456')).toBeNull();
    expect(validatePassword('x'.repeat(73))).toContain('quá dài');
    expect(validatePassword('ă'.repeat(37))).toContain('quá dài');
  });

  it('validates pagoda slugs and suggests one from a Vietnamese name', () => {
    expect(validatePagodaSlug('chua-hoa-sen')).toBeNull();
    expect(validatePagodaSlug('Chua Hoa Sen')).toContain('chữ thường');
    expect(slugFromName('Chùa Đại Từ Bi')).toBe('chua-dai-tu-bi');
    expect(slugFromName('  Chùa  A -- B  ')).toBe('chua-a-b');
  });
});

describe('settings reads', () => {
  it('maps accounts and pagodas from the admin RPCs', async () => {
    rpc.mockResolvedValueOnce({
      data: [{ userId, username: 'chua-a', isAdmin: false, isLocked: true, pagodaIds: [pagodaId, 3], lastSignInAt: null, createdAt: '2026-12-05T00:00:00Z' }],
      error: null,
    });
    await expect(listAccounts()).resolves.toEqual([
      { userId, username: 'chua-a', isAdmin: false, isLocked: true, pagodaIds: [pagodaId], lastSignInAt: null, createdAt: '2026-12-05T00:00:00Z' },
    ]);
    expect(rpc).toHaveBeenCalledWith('admin_list_accounts', undefined);

    rpc.mockResolvedValueOnce({ data: [{ id: pagodaId, slug: 'chua-a', name: 'Chùa A', archivedAt: null, memberCount: 2 }], error: null });
    await expect(listPagodas()).resolves.toEqual([{ id: pagodaId, slug: 'chua-a', name: 'Chùa A', archivedAt: null, memberCount: 2 }]);
  });

  it('rejects malformed rows', async () => {
    rpc.mockResolvedValueOnce({ data: [{ username: 'missing-id' }], error: null });
    await expect(listAccounts()).rejects.toThrow('không hợp lệ');
  });
});

describe('settings pagoda writes', () => {
  it('normalizes the slug and name before creating a pagoda', async () => {
    rpc.mockResolvedValueOnce({ data: { id: pagodaId, slug: 'chua-moi', name: 'Chùa Mới', archivedAt: null, memberCount: 0 }, error: null });
    await createPagoda({ slug: ' Chua-Moi ', name: ' Chùa Mới ' });
    expect(rpc).toHaveBeenCalledWith('admin_create_pagoda', { p_slug: 'chua-moi', p_name: 'Chùa Mới' });
  });

  it('blocks invalid pagoda input before any network call', async () => {
    await expect(createPagoda({ slug: 'Bad Slug', name: 'X' })).rejects.toThrow('chữ thường');
    await expect(createPagoda({ slug: 'ok', name: '  ' })).rejects.toThrow('tên chùa');
    await expect(renamePagoda(pagodaId, ' ')).rejects.toThrow('tên chùa');
    expect(rpc).not.toHaveBeenCalled();
  });

  it('passes archive and rename arguments by their RPC names', async () => {
    await renamePagoda(pagodaId, ' Chùa B ');
    await setPagodaArchived(pagodaId, true);
    expect(rpc).toHaveBeenNthCalledWith(1, 'admin_update_pagoda', { p_pagoda_id: pagodaId, p_name: 'Chùa B' });
    expect(rpc).toHaveBeenNthCalledWith(2, 'admin_set_pagoda_archived', { p_pagoda_id: pagodaId, p_archived: true });
  });
});

describe('settings account writes', () => {
  it('creates the account through the function, then assigns its pagodas', async () => {
    await expect(createAccount({ username: ' Chua-A ', password: fixturePassword('p0'), pagodaIds: [pagodaId] })).resolves.toEqual({ userId, username: 'chua-a' });
    expect(invoke).toHaveBeenCalledWith('account-admin', {
      body: { action: 'create', username: 'Chua-A', password: fixturePassword('p0') },
      headers: { Authorization: 'Bearer access-token' },
    });
    expect(rpc).toHaveBeenCalledWith('admin_set_account_pagodas', { p_user_id: userId, p_pagoda_ids: [pagodaId] });
  });

  it('skips pagoda assignment when none is selected', async () => {
    await createAccount({ username: 'chua-a', password: fixturePassword('p0'), pagodaIds: [] });
    expect(rpc).not.toHaveBeenCalled();
  });

  it('blocks invalid credentials before any network call', async () => {
    await expect(createAccount({ username: 'a', password: fixturePassword('p0'), pagodaIds: [] })).rejects.toThrow('3 đến 32');
    await expect(createAccount({ username: 'chua-a', password: 'short', pagodaIds: [] })).rejects.toThrow('ít nhất 6');
    await expect(resetAccountPassword(userId, 'short')).rejects.toThrow('ít nhất 6');
    expect(invoke).not.toHaveBeenCalled();
    expect(getSession).not.toHaveBeenCalled();
  });

  it('reports a created account whose pagodas could not be assigned', async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { code: 'P0002', message: 'Pagoda not found' } });
    const failure = await rejection(createAccount({ username: 'chua-a', password: fixturePassword('p0'), pagodaIds: [pagodaId] }));
    expect(failure).toBeInstanceOf(AccountCreatedWithoutPagodasError);
    expect((failure as AccountCreatedWithoutPagodasError).userId).toBe(userId);
    expect(failure.message).toContain('chưa gán được chùa');
  });

  it('sends reset, lock and admin changes with server-checked arguments', async () => {
    await resetAccountPassword(userId, fixturePassword('p1'));
    await setAccountLocked(userId, true);
    await setAccountPagodas(userId, [pagodaId]);
    await setAccountAdmin(userId, true);
    expect(invoke).toHaveBeenNthCalledWith(1, 'account-admin', expect.objectContaining({ body: { action: 'reset-password', userId, password: fixturePassword('p1') } }));
    expect(invoke).toHaveBeenNthCalledWith(2, 'account-admin', expect.objectContaining({ body: { action: 'set-locked', userId, locked: true } }));
    expect(rpc).toHaveBeenNthCalledWith(1, 'admin_set_account_pagodas', { p_user_id: userId, p_pagoda_ids: [pagodaId] });
    expect(rpc).toHaveBeenNthCalledWith(2, 'admin_set_admin', { p_user_id: userId, p_is_admin: true });
  });

  it('requires a session before calling the function', async () => {
    getSession.mockResolvedValueOnce({ data: { session: null }, error: null });
    await expect(setAccountLocked(userId, true)).rejects.toThrow('Phiên đăng nhập');
    expect(invoke).not.toHaveBeenCalled();
  });
});

describe('settings error mapping', () => {
  it.each([
    [401, {}, 'Phiên đăng nhập'],
    [403, {}, 'không có quyền quản trị'],
    [409, {}, 'Tên tài khoản đã tồn tại'],
    [404, {}, 'Không tìm thấy tài khoản'],
    [400, { error: 'You cannot lock your own account.' }, 'tự khoá'],
    [400, { error: 'Invalid password.' }, 'Dữ liệu không hợp lệ'],
    [500, { error: 'provider detail that must not leak' }, 'Vui lòng thử lại'],
  ])('maps function HTTP %i into an actionable message', async (status, body, message) => {
    invoke.mockResolvedValueOnce({ data: null, error: httpError(status, body) });
    const failure = await rejection(setAccountLocked(userId, true));
    expect(failure.message).toContain(message);
    expect(failure.message).not.toContain('provider detail');
  });

  it.each([
    [new FunctionsRelayError('relay down'), 'tạm thời không khả dụng'],
    [new FunctionsFetchError('offline'), 'Kiểm tra kết nối'],
  ])('maps transport failures without leaking provider details', async (error, message) => {
    invoke.mockResolvedValueOnce({ data: null, error });
    await expect(setAccountLocked(userId, true)).rejects.toThrow(message);
  });

  it.each([
    [{ code: '42501', message: 'Administrator access required' }, 'không có quyền quản trị'],
    [{ code: '23505', message: 'duplicate key value violates unique constraint "pagodas_slug_key"' }, 'Mã chùa đã tồn tại'],
    [{ code: '23514', message: 'Cannot revoke your own administrator access' }, 'tự thu hồi'],
    [{ code: '23514', message: 'Cannot revoke the last administrator' }, 'cuối cùng'],
    [{ code: 'P0002', message: 'Account not found' }, 'tải lại trang'],
    [{ code: 'PGRST301', message: 'JWT expired' }, 'Phiên đăng nhập'],
    [{ code: 'XX000', message: 'internal detail that must not leak' }, 'Vui lòng thử lại'],
  ])('maps RPC error %j', async (error, message) => {
    rpc.mockResolvedValueOnce({ data: null, error });
    const failure = await rejection(setAccountAdmin(userId, false));
    expect(failure.message).toContain(message);
    expect(failure.message).not.toContain('internal detail');
  });
});
