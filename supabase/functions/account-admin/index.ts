import {
  type AccountAdminService,
  createAccountAdminService,
} from "./account-admin-service.ts";
import { readRequest, RequestError } from "./request-contract.ts";
import { requireAdmin } from "./supabase-client.ts";

type Dependencies = {
  service: AccountAdminService;
  requireAdmin: (request: Request) => Promise<string>;
  origins: () => string[];
};

export function createHandler(deps: Dependencies = {
  service: createAccountAdminService(),
  requireAdmin,
  origins: () =>
    (Deno.env.get("ACCOUNT_ADMIN_ALLOWED_ORIGINS") ?? "").split(",").map((
      value,
    ) => value.trim()).filter(Boolean),
}) {
  return async (request: Request): Promise<Response> => {
    const headers = new Headers({
      "Cache-Control": "private, no-store",
      "Vary": "Origin",
    });
    const origin = request.headers.get("origin");
    const json = (value: unknown, status = 200) =>
      Response.json(value, { status, headers });
    try {
      if (origin) {
        if (!deps.origins().includes(origin)) {
          throw new RequestError("Origin is not allowed.", 403);
        }
        headers.set("Access-Control-Allow-Origin", origin);
        headers.set("Access-Control-Allow-Methods", "POST, OPTIONS");
        headers.set(
          "Access-Control-Allow-Headers",
          "authorization, x-client-info, apikey, content-type",
        );
      }
      if (request.method === "OPTIONS") {
        return new Response(null, { status: 204, headers });
      }
      if (request.method !== "POST") {
        headers.set("Allow", "POST, OPTIONS");
        throw new RequestError("Method not allowed.", 405);
      }
      const path = new URL(request.url).pathname.replace(/\/$/, "");
      if (path !== "/account-admin" && path !== "/functions/v1/account-admin") {
        throw new RequestError("Not found.", 404);
      }
      // Authenticate before parsing so unauthenticated callers learn nothing
      // about the request contract.
      const actorId = await deps.requireAdmin(request);
      const input = await readRequest(request);
      switch (input.action) {
        case "create":
          return json(
            await deps.service.createAccount({
              actorId,
              username: input.username,
              password: input.password,
            }),
          );
        case "reset-password":
          await deps.service.resetPassword({
            actorId,
            userId: input.userId,
            password: input.password,
          });
          return json({ ok: true });
        case "set-locked":
          return json(
            await deps.service.setLocked({
              actorId,
              userId: input.userId,
              locked: input.locked,
            }),
          );
        default: {
          const exhaustive: never = input;
          throw new Error(`Unhandled action: ${exhaustive}`);
        }
      }
    } catch (error) {
      if (error instanceof RequestError) {
        return json({ error: error.message }, error.status);
      }
      // Never log the request or provider exceptions: they can carry passwords.
      console.error("Account admin request failed", {
        method: request.method,
      });
      return json(
        { error: "The account request could not be completed." },
        500,
      );
    }
  };
}

if (import.meta.main) Deno.serve(createHandler());
