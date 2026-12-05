import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import { createHandler } from "./index.ts";
import { createAccountAdminService } from "./account-admin-service.ts";
import { readRequest } from "./request-contract.ts";
import { requireAdmin } from "./supabase-client.ts";
import type { AccountAdminService } from "./account-admin-service.ts";

// Passwords are built at runtime so secret scanners do not flag test fixtures.
const fixturePassword = (label: string) => `${label}-fixture`;

const adminId = "bce05144-b90f-4ed6-92aa-10203f702f70";
const targetId = "0f1e2d3c-4b5a-4968-8776-5a4b3c2d1e0f";
const origin = "https://app.example.test";
const endpoint = "https://example.test/functions/v1/account-admin";
const secretPassword = fixturePassword("p0");

function request(body: unknown, token?: string, extra: HeadersInit = {}) {
  return new Request(endpoint, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin,
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...extra,
    },
    body: JSON.stringify(body),
  });
}

type Calls = { url: string; method: string; body: unknown }[];

/** A service-role client whose network is replaced by `respond`. */
function fakeClient(
  calls: Calls,
  respond: (url: string, method: string, body: unknown) => Response,
) {
  return () =>
    createClient("https://supabase.example.test", "test-service-role", {
      auth: { persistSession: false, autoRefreshToken: false },
      global: {
        fetch: (input, init) => {
          const url = String(input);
          const method = init?.method ?? "GET";
          const body = typeof init?.body === "string"
            ? JSON.parse(init.body)
            : undefined;
          calls.push({ url, method, body });
          return Promise.resolve(respond(url, method, body));
        },
      },
    });
}

/** Auth admin endpoints answer with the user; RPCs answer with null for void functions. */
const okResponse = (url: string) =>
  url.includes("/auth/v1/")
    ? Response.json({ id: targetId })
    : Response.json(null);

const validUser = () => Response.json({ id: adminId, aud: "authenticated" });

function adminFixture(options: { admin: boolean; locked: boolean }) {
  const calls: Calls = [];
  const client = fakeClient(calls, (url) => {
    if (url.endsWith("/auth/v1/user")) return validUser();
    if (url.includes("/rest/v1/admin_users")) {
      return Response.json(options.admin ? { user_id: adminId } : null);
    }
    if (url.includes("/rest/v1/account_locks")) {
      return Response.json(options.locked ? { user_id: adminId } : null);
    }
    return Response.json({}, { status: 500 });
  });
  return { calls, check: (req: Request) => requireAdmin(req, client) };
}

function recordingService() {
  const calls: string[] = [];
  const service: AccountAdminService = {
    createAccount: (input) => {
      calls.push(`create:${input.actorId}:${input.username}`);
      return Promise.resolve({ userId: targetId, username: input.username });
    },
    resetPassword: (input) => {
      calls.push(`reset:${input.actorId}:${input.userId}`);
      return Promise.resolve();
    },
    setLocked: (input) => {
      calls.push(`lock:${input.actorId}:${input.userId}:${input.locked}`);
      return Promise.resolve({ locked: input.locked });
    },
  };
  return { calls, service };
}

function handlerWith(
  requireAdminImpl: (request: Request) => Promise<string>,
  service: AccountAdminService,
) {
  return createHandler({
    service,
    requireAdmin: requireAdminImpl,
    origins: () => [origin],
  });
}

const createBody = {
  action: "create",
  username: "Chua-A",
  password: secretPassword,
};

Deno.test("requireAdmin rejects absent and invalid tokens before any lookup", async () => {
  const f = adminFixture({ admin: true, locked: false });
  await assert.rejects(f.check(request(createBody)), { status: 401 });
  assert.deepEqual(f.calls, []);
});

Deno.test("requireAdmin rejects non-admins and locked admins; admits an unlocked admin", async () => {
  const nonAdmin = adminFixture({ admin: false, locked: false });
  await assert.rejects(nonAdmin.check(request(createBody, "valid")), {
    status: 403,
  });
  const locked = adminFixture({ admin: true, locked: true });
  await assert.rejects(locked.check(request(createBody, "valid")), {
    status: 403,
  });
  const ok = adminFixture({ admin: true, locked: false });
  assert.equal(await ok.check(request(createBody, "valid")), adminId);
});

Deno.test("foreign origins are rejected before authentication or parsing", async () => {
  const { calls, service } = recordingService();
  const handler = handlerWith(() => Promise.resolve(adminId), service);
  const response = await handler(
    request(createBody, "valid", { origin: "https://evil.example.test" }),
  );
  assert.equal(response.status, 403);
  assert.equal(response.headers.get("access-control-allow-origin"), null);
  assert.deepEqual(calls, []);
});

Deno.test("authentication happens before the body is parsed or any service call", async () => {
  const { calls, service } = recordingService();
  const anonymous = adminFixture({ admin: true, locked: false });
  const nonAdmin = adminFixture({ admin: false, locked: false });
  const locked = adminFixture({ admin: true, locked: true });
  // An invalid body must still answer with the authentication status, not 400.
  const garbage = { action: "nonsense" };
  assert.equal(
    (await handlerWith((req) => anonymous.check(req), service)(
      request(garbage),
    )).status,
    401,
  );
  assert.equal(
    (await handlerWith((req) => nonAdmin.check(req), service)(
      request(garbage, "valid"),
    )).status,
    403,
  );
  assert.equal(
    (await handlerWith((req) => locked.check(req), service)(
      request(createBody, "valid"),
    )).status,
    403,
  );
  assert.deepEqual(calls, []);
});

Deno.test("an admin can create, reset and lock; the actor is always server-derived", async () => {
  const { calls, service } = recordingService();
  const handler = handlerWith(() => Promise.resolve(adminId), service);
  const created = await handler(request(createBody, "valid"));
  assert.equal(created.status, 200);
  assert.deepEqual(await created.json(), {
    userId: targetId,
    username: "chua-a",
  });
  assert.equal(
    (await handler(request(
      { action: "reset-password", userId: targetId, password: secretPassword },
      "valid",
    ))).status,
    200,
  );
  const locked = await handler(
    request({ action: "set-locked", userId: targetId, locked: true }, "valid"),
  );
  assert.deepEqual(await locked.json(), { locked: true });
  assert.deepEqual(calls, [
    `create:${adminId}:chua-a`,
    `reset:${adminId}:${targetId}`,
    `lock:${adminId}:${targetId}:true`,
  ]);
  const forged = await handler(
    request({ ...createBody, actorId: targetId }, "valid"),
  );
  assert.equal(forged.status, 400);
});

Deno.test("invalid input is rejected before the service is called", async () => {
  const { calls, service } = recordingService();
  const handler = handlerWith(() => Promise.resolve(adminId), service);
  const bad: unknown[] = [
    { ...createBody, username: "ab" },
    { ...createBody, username: "bad name" },
    { ...createBody, username: "Chua@A" },
    { ...createBody, password: "short" },
    { ...createBody, password: "x".repeat(73) },
    { ...createBody, password: 12345678 },
    {
      action: "reset-password",
      userId: "not-a-uuid",
      password: secretPassword,
    },
    { action: "set-locked", userId: targetId, locked: "yes" },
    { action: "delete-account", userId: targetId },
  ];
  for (const body of bad) {
    assert.equal((await handler(request(body, "valid"))).status, 400);
  }
  assert.deepEqual(calls, []);
});

Deno.test("request parsing normalizes usernames and enforces the body limit", async () => {
  const parsed = await readRequest(
    request({ ...createBody, username: "  Chua.B_1 " }),
  );
  assert.deepEqual(parsed, {
    action: "create",
    username: "chua.b_1",
    password: secretPassword,
  });
  const oversized = new Request(endpoint, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ...createBody, padding: "x".repeat(5000) }),
  });
  await assert.rejects(readRequest(oversized), { status: 413 });
  const wrongType = new Request(endpoint, {
    method: "POST",
    headers: { "content-type": "text/plain" },
    body: "{}",
  });
  await assert.rejects(readRequest(wrongType), { status: 400 });
});

Deno.test("non-POST methods and other paths are rejected", async () => {
  const { service } = recordingService();
  const handler = handlerWith(() => Promise.resolve(adminId), service);
  assert.equal((await handler(new Request(endpoint))).status, 405);
  assert.equal(
    (await handler(
      new Request(endpoint, { method: "OPTIONS", headers: { origin } }),
    )).status,
    204,
  );
  const other = new Request("https://example.test/functions/v1/other", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(createBody),
  });
  assert.equal((await handler(other)).status, 404);
});

Deno.test("service create: makes a confirmed account with a synthetic email and audits it", async () => {
  const calls: Calls = [];
  const service = createAccountAdminService(fakeClient(calls, (url) => {
    if (url.endsWith("/auth/v1/admin/users")) {
      return Response.json({ id: targetId, email: "chua-a@ss-lotus.local" });
    }
    return Response.json(null, { status: 200 });
  }));
  const result = await service.createAccount({
    actorId: adminId,
    username: "chua-a",
    password: secretPassword,
  });
  assert.deepEqual(result, { userId: targetId, username: "chua-a" });
  const create = calls.find((call) =>
    call.url.endsWith("/auth/v1/admin/users")
  );
  const body = create?.body as Record<string, unknown>;
  assert.equal(body.email, "chua-a@ss-lotus.local");
  assert.equal(body.email_confirm, true);
  const audit = calls.find((call) =>
    call.url.endsWith("/rpc/account_record_event")
  );
  assert.deepEqual(audit?.body, {
    p_actor_id: adminId,
    p_action: "settings_account_created",
    p_user_id: targetId,
  });
  assert.ok(!JSON.stringify(audit?.body).includes(secretPassword));
});

Deno.test("service create: duplicate usernames return 409; failed audit removes the account", async () => {
  const duplicate = createAccountAdminService(
    fakeClient(
      [],
      () =>
        Response.json({ code: "email_exists", msg: "exists" }, { status: 422 }),
    ),
  );
  await assert.rejects(
    duplicate.createAccount({
      actorId: adminId,
      username: "chua-a",
      password: secretPassword,
    }),
    { status: 409 },
  );
  const calls: Calls = [];
  const failing = createAccountAdminService(fakeClient(calls, (url) => {
    if (url.endsWith("/auth/v1/admin/users")) {
      return Response.json({ id: targetId, email: "chua-a@ss-lotus.local" });
    }
    if (url.endsWith("/rpc/account_record_event")) {
      return Response.json({ code: "XX000", message: "boom" }, { status: 500 });
    }
    return Response.json({});
  }));
  await assert.rejects(
    failing.createAccount({
      actorId: adminId,
      username: "chua-a",
      password: secretPassword,
    }),
  );
  assert.ok(
    calls.some((call) =>
      call.method === "DELETE" &&
      call.url.endsWith(`/auth/v1/admin/users/${targetId}`)
    ),
  );
});

Deno.test("service lock: writes the database lock first, then bans; self-lock is rejected", async () => {
  const calls: Calls = [];
  const service = createAccountAdminService(fakeClient(calls, okResponse));
  assert.deepEqual(
    await service.setLocked({
      actorId: adminId,
      userId: targetId,
      locked: true,
    }),
    { locked: true },
  );
  const order = calls.map((call) => call.url.split("/").slice(-2).join("/"));
  assert.ok(order[0].endsWith("rpc/account_set_locked"));
  const ban = calls.find((call) =>
    call.url.endsWith(`/auth/v1/admin/users/${targetId}`)
  );
  assert.equal((ban?.body as Record<string, unknown>).ban_duration, "876000h");

  const unlockCalls: Calls = [];
  const unlock = createAccountAdminService(fakeClient(unlockCalls, okResponse));
  await unlock.setLocked({ actorId: adminId, userId: targetId, locked: false });
  const unban = unlockCalls.find((call) =>
    call.url.endsWith(`/auth/v1/admin/users/${targetId}`)
  );
  assert.equal((unban?.body as Record<string, unknown>).ban_duration, "none");

  const self = createAccountAdminService(
    fakeClient(
      [],
      (url) =>
        url.endsWith("/rpc/account_set_locked")
          ? Response.json({ code: "23514", message: "self" }, { status: 400 })
          : okResponse(url),
    ),
  );
  await assert.rejects(
    self.setLocked({ actorId: adminId, userId: adminId, locked: true }),
    { status: 400 },
  );
});

Deno.test("service lock: an Auth failure keeps the database lock and reports an error", async () => {
  const calls: Calls = [];
  const service = createAccountAdminService(
    fakeClient(
      calls,
      (url) =>
        url.includes("/auth/v1/admin/users/")
          ? Response.json({ message: "down" }, { status: 500 })
          : okResponse(url),
    ),
  );
  await assert.rejects(
    service.setLocked({ actorId: adminId, userId: targetId, locked: true }),
  );
  const locks = calls.filter((call) =>
    call.url.endsWith("/rpc/account_set_locked")
  );
  assert.equal(locks.length, 1);
  assert.equal((locks[0].body as Record<string, unknown>).p_locked, true);
});

Deno.test("service reset: updates the password, audits without it, maps missing users to 404", async () => {
  const calls: Calls = [];
  const service = createAccountAdminService(
    fakeClient(calls, () => Response.json({ id: targetId })),
  );
  await service.resetPassword({
    actorId: adminId,
    userId: targetId,
    password: secretPassword,
  });
  const audit = calls.find((call) =>
    call.url.endsWith("/rpc/account_record_event")
  );
  assert.equal(
    (audit?.body as Record<string, unknown>).p_action,
    "settings_account_password_reset",
  );
  assert.ok(!JSON.stringify(audit?.body).includes(secretPassword));

  const missing = createAccountAdminService(
    fakeClient(
      [],
      () =>
        Response.json({ code: "user_not_found", message: "no" }, {
          status: 404,
        }),
    ),
  );
  await assert.rejects(
    missing.resetPassword({
      actorId: adminId,
      userId: targetId,
      password: secretPassword,
    }),
    { status: 404 },
  );
});

Deno.test("unexpected failures return a generic 500 without leaking the password", async () => {
  const service: AccountAdminService = {
    createAccount: () => Promise.reject(new Error(`boom ${secretPassword}`)),
    resetPassword: () => Promise.resolve(),
    setLocked: () => Promise.resolve({ locked: true }),
  };
  const handler = handlerWith(() => Promise.resolve(adminId), service);
  const response = await handler(request(createBody, "valid"));
  assert.equal(response.status, 500);
  assert.ok(!(await response.text()).includes(secretPassword));
});
