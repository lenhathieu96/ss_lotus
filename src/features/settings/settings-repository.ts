import { FunctionsHttpError, FunctionsRelayError } from '@supabase/supabase-js';
import { supabase, supabaseConfigurationError } from '@data/network/supabase/browser-client';
import { usernameToAuthEmail } from '@features/auth/auth-repository';
import { isAuthenticationFailure } from '@lib/supabase/auth-errors';

/** Administration of accounts and pagodas for the settings page. */

export type ManagedAccount = Readonly<{
  userId: string;
  username: string;
  isAdmin: boolean;
  isLocked: boolean;
  pagodaIds: readonly string[];
  lastSignInAt: string | null;
  createdAt: string;
}>;

export type ManagedPagoda = Readonly<{
  id: string;
  slug: string;
  name: string;
  archivedAt: string | null;
  memberCount: number;
}>;

export type CreatedAccount = Readonly<{ userId: string; username: string }>;

export const MIN_PASSWORD_LENGTH = 6;
/** Supabase Auth rejects passwords above 72 bytes. */
export const MAX_PASSWORD_BYTES = 72;
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** The account exists but its pagodas could not be assigned; the caller should reload and retry. */
export class AccountCreatedWithoutPagodasError extends Error {
  constructor(readonly userId: string, readonly cause: unknown) {
    super('Đã tạo tài khoản nhưng chưa gán được chùa. Hãy gán chùa lại cho tài khoản này.');
    this.name = 'AccountCreatedWithoutPagodasError';
  }
}

function client() {
  if (!supabase) throw new Error(supabaseConfigurationError ?? 'Thiếu cấu hình Supabase.');
  return supabase;
}

// ---------------------------------------------------------------------------
// Validation and formatting helpers
// ---------------------------------------------------------------------------

export function validateUsername(username: string): string | null {
  if (usernameToAuthEmail(username)) return null;
  return 'Tài khoản phải có từ 3 đến 32 ký tự: chữ, số, dấu chấm, gạch dưới hoặc gạch ngang.';
}

export function validatePassword(password: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) return `Mật khẩu phải có ít nhất ${MIN_PASSWORD_LENGTH} ký tự.`;
  if (new TextEncoder().encode(password).length > MAX_PASSWORD_BYTES) return 'Mật khẩu quá dài.';
  return null;
}

export function validatePagodaSlug(slug: string): string | null {
  if (SLUG_PATTERN.test(slug.trim().toLowerCase())) return null;
  return 'Mã chùa chỉ gồm chữ thường, số và dấu gạch ngang, ví dụ chua-hoa-sen.';
}

/** Suggests a slug from a Vietnamese pagoda name, for example "Chùa Hoa Sen" -> "chua-hoa-sen". */
export function slugFromName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// ---------------------------------------------------------------------------
// Row mapping
// ---------------------------------------------------------------------------

function text(row: Record<string, unknown>, key: string): string {
  const value = row[key];
  if (typeof value !== 'string' || !value) throw new Error('Dữ liệu quản trị không hợp lệ.');
  return value;
}

function nullableText(row: Record<string, unknown>, key: string): string | null {
  const value = row[key];
  return typeof value === 'string' && value ? value : null;
}

function toAccount(row: Record<string, unknown>): ManagedAccount {
  const pagodaIds = Array.isArray(row.pagodaIds) ? row.pagodaIds.filter((id): id is string => typeof id === 'string') : [];
  return {
    userId: text(row, 'userId'),
    username: text(row, 'username'),
    isAdmin: row.isAdmin === true,
    isLocked: row.isLocked === true,
    pagodaIds,
    lastSignInAt: nullableText(row, 'lastSignInAt'),
    createdAt: text(row, 'createdAt'),
  };
}

function toPagoda(row: Record<string, unknown>): ManagedPagoda {
  return {
    id: text(row, 'id'),
    slug: text(row, 'slug'),
    name: text(row, 'name'),
    archivedAt: nullableText(row, 'archivedAt'),
    memberCount: Number(row.memberCount) || 0,
  };
}

function rows(data: unknown): Record<string, unknown>[] {
  return Array.isArray(data) ? data as Record<string, unknown>[] : [];
}

// ---------------------------------------------------------------------------
// Error mapping
// ---------------------------------------------------------------------------

const SESSION_EXPIRED = 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
const NOT_ADMIN = 'Bạn không có quyền quản trị.';

function throwRpcError(error: { code?: string; message: string }): never {
  if (isAuthenticationFailure(error)) throw new Error(SESSION_EXPIRED);
  if (error.code === '42501') throw new Error(NOT_ADMIN);
  if (error.code === '23505') throw new Error('Mã chùa đã tồn tại. Hãy chọn mã khác.');
  if (error.code === '23514') {
    if (error.message.includes('last')) throw new Error('Không thể thu hồi quản trị viên cuối cùng.');
    throw new Error('Bạn không thể tự thu hồi quyền quản trị của chính mình.');
  }
  if (error.code === 'P0002') throw new Error('Không tìm thấy dữ liệu. Hãy tải lại trang rồi thử lại.');
  if (error.code === '22023') throw new Error('Dữ liệu không hợp lệ.');
  throw new Error('Không thể xử lý yêu cầu. Vui lòng thử lại.');
}

async function callRpc<T = unknown>(name: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await client().rpc(name, args);
  if (error) {
    // Codes and messages are safe to log; the thrown message stays generic for the UI.
    console.error(`Settings RPC ${name} failed`, { code: error.code, message: error.message, hint: error.hint });
    throwRpcError(error);
  }
  return data as T;
}

type AccountAction = 'create' | 'reset-password' | 'set-locked';

async function invokeAccountAdmin<T>(action: AccountAction, payload: Record<string, unknown>): Promise<T> {
  const provider = client();
  const { data: session, error: sessionError } = await provider.auth.getSession();
  if (sessionError || !session.session?.access_token) throw new Error(SESSION_EXPIRED);
  const { data, error } = await provider.functions.invoke<T>('account-admin', {
    body: { action, ...payload },
    headers: { Authorization: `Bearer ${session.session.access_token}` },
  });
  if (error instanceof FunctionsHttpError) {
    const response = error.context as Response;
    const body = await response.json().catch(() => null) as { error?: unknown } | null;
    if (response.status === 401) throw new Error(SESSION_EXPIRED);
    if (response.status === 403) throw new Error(NOT_ADMIN);
    if (response.status === 409) throw new Error('Tên tài khoản đã tồn tại.');
    if (response.status === 404) throw new Error('Không tìm thấy tài khoản. Hãy tải lại danh sách.');
    if (response.status === 400) {
      if (typeof body?.error === 'string' && body.error.includes('own account')) {
        throw new Error('Bạn không thể tự khoá tài khoản của chính mình.');
      }
      throw new Error('Dữ liệu không hợp lệ.');
    }
    throw new Error('Không thể xử lý yêu cầu tài khoản. Vui lòng thử lại.');
  }
  if (error instanceof FunctionsRelayError) throw new Error('Dịch vụ tài khoản tạm thời không khả dụng. Vui lòng thử lại.');
  if (error) throw new Error('Không thể kết nối dịch vụ tài khoản. Kiểm tra kết nối và thử lại.');
  return data as T;
}

// ---------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------

export async function listAccounts(): Promise<ManagedAccount[]> {
  return rows(await callRpc('admin_list_accounts')).map(toAccount);
}

export async function listPagodas(): Promise<ManagedPagoda[]> {
  return rows(await callRpc('admin_list_pagodas')).map(toPagoda);
}

// ---------------------------------------------------------------------------
// Pagoda management
// ---------------------------------------------------------------------------

export async function createPagoda(input: { slug: string; name: string }): Promise<ManagedPagoda> {
  const slug = input.slug.trim().toLowerCase();
  const name = input.name.trim();
  const slugProblem = validatePagodaSlug(slug);
  if (slugProblem) throw new Error(slugProblem);
  if (!name) throw new Error('Hãy nhập tên chùa.');
  return toPagoda(await callRpc<Record<string, unknown>>('admin_create_pagoda', { p_slug: slug, p_name: name }));
}

export async function renamePagoda(pagodaId: string, name: string): Promise<void> {
  const trimmed = name.trim();
  if (!trimmed) throw new Error('Hãy nhập tên chùa.');
  await callRpc('admin_update_pagoda', { p_pagoda_id: pagodaId, p_name: trimmed });
}

export async function setPagodaArchived(pagodaId: string, archived: boolean): Promise<void> {
  await callRpc('admin_set_pagoda_archived', { p_pagoda_id: pagodaId, p_archived: archived });
}

// ---------------------------------------------------------------------------
// Account management
// ---------------------------------------------------------------------------

export async function setAccountPagodas(userId: string, pagodaIds: readonly string[]): Promise<void> {
  await callRpc('admin_set_account_pagodas', { p_user_id: userId, p_pagoda_ids: [...pagodaIds] });
}

export async function setAccountAdmin(userId: string, isAdmin: boolean): Promise<void> {
  await callRpc('admin_set_admin', { p_user_id: userId, p_is_admin: isAdmin });
}

/** Creates the account, then assigns its pagodas. The password is never stored or logged here. */
export async function createAccount(input: {
  username: string;
  password: string;
  pagodaIds: readonly string[];
}): Promise<CreatedAccount> {
  const usernameProblem = validateUsername(input.username);
  if (usernameProblem) throw new Error(usernameProblem);
  const passwordProblem = validatePassword(input.password);
  if (passwordProblem) throw new Error(passwordProblem);
  const created = await invokeAccountAdmin<CreatedAccount>('create', {
    username: input.username.trim(),
    password: input.password,
  });
  if (input.pagodaIds.length > 0) {
    try {
      await setAccountPagodas(created.userId, input.pagodaIds);
    } catch (cause) {
      throw new AccountCreatedWithoutPagodasError(created.userId, cause);
    }
  }
  return created;
}

export async function resetAccountPassword(userId: string, password: string): Promise<void> {
  const problem = validatePassword(password);
  if (problem) throw new Error(problem);
  await invokeAccountAdmin('reset-password', { userId, password });
}

export async function setAccountLocked(userId: string, locked: boolean): Promise<void> {
  await invokeAccountAdmin('set-locked', { userId, locked });
}
