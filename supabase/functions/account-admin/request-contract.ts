export class RequestError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export const actions = ["create", "reset-password", "set-locked"] as const;
export type Action = typeof actions[number];

export type AccountAdminRequest =
  | { action: "create"; username: string; password: string }
  | { action: "reset-password"; userId: string; password: string }
  | { action: "set-locked"; userId: string; locked: boolean };

/** Mirrors usernamePattern in src/features/auth/auth-repository.ts. */
export const usernamePattern = /^[a-z0-9][a-z0-9._-]{2,31}$/;
/** Synthetic address domain; the browser derives the same email at sign-in. */
export const accountEmailDomain = "ss-lotus.local";
export const minPasswordLength = 6;
/** Supabase Auth rejects passwords above 72 bytes (bcrypt limit). */
export const maxPasswordBytes = 72;

const limit = 4 * 1024;
const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function invalid(message = "Invalid request body."): never {
  throw new RequestError(message, 400);
}

function userId(input: Record<string, unknown>): string {
  const value = input.userId;
  if (typeof value !== "string" || !uuidPattern.test(value)) {
    invalid("Invalid userId.");
  }
  return value as string;
}

function password(input: Record<string, unknown>): string {
  const value = input.password;
  if (typeof value !== "string") invalid("Invalid password.");
  const text = value as string;
  if (
    text.length < minPasswordLength ||
    new TextEncoder().encode(text).length > maxPasswordBytes
  ) invalid("Invalid password.");
  return text;
}

export function accountEmail(username: string): string {
  return `${username}@${accountEmailDomain}`;
}

/** Count bytes while reading: Content-Length is neither required nor trusted. */
export async function readRequest(
  request: Request,
): Promise<AccountAdminRequest> {
  if (
    request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !==
      "application/json"
  ) invalid("Content-Type must be application/json.");
  const declared = Number(request.headers.get("content-length"));
  if (declared > limit) throw new RequestError("Request body too large.", 413);
  const reader = request.body?.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  if (reader) {
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > limit) {
          await reader.cancel();
          throw new RequestError("Request body too large.", 413);
        }
        chunks.push(value);
      }
    } finally {
      reader.releaseLock();
    }
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  let input: unknown;
  try {
    input = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    invalid();
  }
  if (!input || typeof input !== "object" || Array.isArray(input)) invalid();
  const object = input as Record<string, unknown>;
  if (!actions.includes(object.action as Action)) invalid("Unknown action.");
  if ("actorId" in object) invalid("actorId is server-owned.");
  switch (object.action as Action) {
    case "create": {
      const raw = object.username;
      const username = typeof raw === "string" ? raw.trim().toLowerCase() : "";
      if (!usernamePattern.test(username)) invalid("Invalid username.");
      return { action: "create", username, password: password(object) };
    }
    case "reset-password":
      return {
        action: "reset-password",
        userId: userId(object),
        password: password(object),
      };
    case "set-locked":
      if (typeof object.locked !== "boolean") invalid("Invalid locked flag.");
      return {
        action: "set-locked",
        userId: userId(object),
        locked: object.locked as boolean,
      };
  }
}
