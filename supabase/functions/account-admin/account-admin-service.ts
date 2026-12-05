import { accountEmail, RequestError } from "./request-contract.ts";
import { type ServiceClient, serviceClient } from "./supabase-client.ts";

export interface AccountAdminService {
  createAccount(
    input: { actorId: string; username: string; password: string },
  ): Promise<{ userId: string; username: string }>;
  resetPassword(
    input: { actorId: string; userId: string; password: string },
  ): Promise<void>;
  setLocked(
    input: { actorId: string; userId: string; locked: boolean },
  ): Promise<{ locked: boolean }>;
}

/** Roughly one hundred years; Supabase Auth has no "ban forever" value. */
const permanentBan = "876000h";

type ProviderError = { code?: string; status?: number } | null;

/** Maps database/Auth errors to client-safe responses. Messages are never provider text. */
function rpcFailure(error: ProviderError): never {
  switch (error?.code) {
    case "42501":
      throw new RequestError("Administrator access required.", 403);
    case "23514":
      throw new RequestError("You cannot lock your own account.", 400);
    case "P0002":
      throw new RequestError("Account not found.", 404);
    case "22023":
      throw new RequestError("Invalid request.", 400);
  }
  throw new Error("Account operation failed.");
}

export function createAccountAdminService(
  getClient: () => ServiceClient = serviceClient,
): AccountAdminService {
  async function recordEvent(
    client: ServiceClient,
    actorId: string,
    action: string,
    userId: string,
  ) {
    const { error } = await client.rpc("account_record_event", {
      p_actor_id: actorId,
      p_action: action,
      p_user_id: userId,
    });
    if (error) rpcFailure(error);
  }

  return {
    async createAccount({ actorId, username, password }) {
      const client = getClient();
      const { data, error } = await client.auth.admin.createUser({
        email: accountEmail(username),
        password,
        email_confirm: true,
        user_metadata: { username },
      });
      if (error || !data.user) {
        if (error?.code === "email_exists" || error?.status === 422) {
          throw new RequestError("Username already exists.", 409);
        }
        throw new Error("Account creation failed.");
      }
      const userId = data.user.id;
      try {
        await recordEvent(client, actorId, "settings_account_created", userId);
      } catch (failure) {
        // An account without an audit row is not acceptable: undo the creation.
        await client.auth.admin.deleteUser(userId);
        throw failure;
      }
      return { userId, username };
    },

    async resetPassword({ actorId, userId, password }) {
      const client = getClient();
      const { error } = await client.auth.admin.updateUserById(userId, {
        password,
      });
      if (error) {
        if (error.code === "user_not_found" || error.status === 404) {
          throw new RequestError("Account not found.", 404);
        }
        throw new Error("Password reset failed.");
      }
      await recordEvent(
        client,
        actorId,
        "settings_account_password_reset",
        userId,
      );
    },

    async setLocked({ actorId, userId, locked }) {
      const client = getClient();
      // The database lock is authoritative and takes effect on the next request;
      // it is written first so a failure in Auth never leaves a locked account open.
      const { error } = await client.rpc("account_set_locked", {
        p_actor_id: actorId,
        p_user_id: userId,
        p_locked: locked,
      });
      if (error) rpcFailure(error);
      const { error: banError } = await client.auth.admin.updateUserById(
        userId,
        { ban_duration: locked ? permanentBan : "none" },
      );
      if (banError) throw new Error("Account lock could not be synchronized.");
      return { locked };
    },
  };
}
