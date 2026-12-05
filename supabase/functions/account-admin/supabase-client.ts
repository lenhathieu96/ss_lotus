import { createClient } from "@supabase/supabase-js";
import { RequestError } from "./request-contract.ts";

function required(name: string): string {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`Missing configuration: ${name}`);
  return value;
}

/** Never forward request headers to this privileged client. */
export function serviceClient() {
  return createClient(
    required("SUPABASE_URL"),
    required("SUPABASE_SERVICE_ROLE_KEY"),
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
}

export type ServiceClient = ReturnType<typeof serviceClient>;

/**
 * Verifies the bearer token with Auth, then requires an administrator who is not
 * locked. Same boundary as the library function, plus the account-lock check.
 */
export async function requireAdmin(
  request: Request,
  getClient: () => ServiceClient = serviceClient,
): Promise<string> {
  const token = request.headers.get("authorization")?.match(/^Bearer\s+(\S+)$/i)
    ?.[1];
  if (!token) throw new RequestError("Authentication is required.", 401);
  const client = getClient();
  // getUser validates the token with Auth; decoding editable claims is insufficient.
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) {
    throw new RequestError("Authentication is required.", 401);
  }
  const { data: admin, error: adminError } = await client.from("admin_users")
    .select("user_id").eq("user_id", data.user.id).maybeSingle();
  if (adminError) throw new Error("Admin lookup failed.");
  if (!admin) throw new RequestError("Administrator access required.", 403);
  const { data: lock, error: lockError } = await client.from("account_locks")
    .select("user_id").eq("user_id", data.user.id).maybeSingle();
  if (lockError) throw new Error("Lock lookup failed.");
  if (lock) throw new RequestError("Administrator access required.", 403);
  return data.user.id;
}
