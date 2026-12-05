import 'server-only';

import { cache } from 'react';
import { cookies } from 'next/headers';
import { createServerSupabaseClient } from '@lib/supabase/server-client';
import { activePagodaPreferenceKey, activePagodaPreferenceValue } from '@lib/supabase/pagoda-preference';
import { isAuthenticationFailure, isPermissionFailure } from '@lib/supabase/auth-errors';
import type { PagodaAccess } from '@features/pagodas/pagoda-client';

export type ReadyAuthBootstrap = Readonly<{
  kind: 'ready';
  userId: string;
  username: string;
  pagodas: PagodaAccess[];
  activePagoda: PagodaAccess;
  isLibraryAdmin: boolean;
}>;

export type ServerAuthBootstrap = ReadyAuthBootstrap
  | Readonly<{ kind: 'unauthenticated' }>
  | Readonly<{ kind: 'empty-access' }>
  | Readonly<{ kind: 'locked' }>
  | Readonly<{ kind: 'error' }>;

function selectActivePagoda(pagodas: PagodaAccess[], preferredId: string | null): PagodaAccess | null {
  return pagodas.find((pagoda) => pagoda.id === preferredId) ?? pagodas[0] ?? null;
}

function usernameFromClaims(claims: Record<string, unknown>): string {
  const email = claims.email;
  if (typeof email !== 'string') return 'Tài khoản';
  return email.split('@', 1)[0] || 'Tài khoản';
}

/**
 * React cache scopes this work to one server render request.  Do not replace it
 * with a process-wide cache: membership and administrator access are user data.
 */
export const loadServerAuthBootstrap = cache(async (): Promise<ServerAuthBootstrap> => {
  const supabase = await createServerSupabaseClient();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;
  if (claimsError) return isAuthenticationFailure(claimsError) ? { kind: 'unauthenticated' } : { kind: 'error' };
  if (typeof claims?.sub !== 'string') return { kind: 'unauthenticated' };

  const userId = claims.sub;
  // One RPC returns the admin flag and pagodas to save a database round trip.
  const { data, error } = await supabase.rpc('get_auth_bootstrap');
  if (error) {
    if (isAuthenticationFailure(error)) return { kind: 'unauthenticated' };
    if (isPermissionFailure(error)) return { kind: 'empty-access' };
    return { kind: 'error' };
  }

  const payload = (data ?? {}) as { isAdmin?: unknown; locked?: unknown; pagodas?: unknown };
  // A locked account keeps a valid session until it expires; the database already
  // withholds its data, so show the reason instead of an empty dashboard.
  if (payload.locked === true) return { kind: 'locked' };
  const pagodas = (Array.isArray(payload.pagodas) ? payload.pagodas : []) as PagodaAccess[];
  const cookieStore = await cookies();
  const preferredId = activePagodaPreferenceValue(cookieStore.get(activePagodaPreferenceKey(userId))?.value);
  const activePagoda = selectActivePagoda(pagodas, preferredId);
  if (!activePagoda) return { kind: 'empty-access' };

  return { kind: 'ready', userId, username: usernameFromClaims(claims), pagodas, activePagoda, isLibraryAdmin: payload.isAdmin === true };
});
