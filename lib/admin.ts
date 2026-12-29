import { isSameOriginRequest } from "@freebuff/auth";
import { freebuff } from "./freebuff";
import { getDb, getEnv, getSetting, setSetting } from "./db";
import type { AppEnv } from "./types";

type AdminResult =
  | { ok: true; user: { sub: string; name?: string; email?: string }; env: AppEnv; db: AppEnv["DB"] }
  | { ok: false; status: number; error: string };

/** Only the first Freebuff account that opens the panel becomes owner (Matthias). */
export async function requireAdmin(): Promise<AdminResult> {
  const env = await getEnv();
  const origin = env.APP_ORIGIN ?? process.env.APP_ORIGIN ?? "";
  let host = "";
  try {
    host = new URL(origin).hostname;
  } catch {
    host = "";
  }
  const localHost = host === "localhost" || host === "127.0.0.1" || host.endsWith(".agent37.app") || host.endsWith(".freebuff.site");
  const localBypass = env.ALLOW_LOCAL_ADMIN === "1" && localHost;

  let user: { sub: string; name?: string; email?: string } | null = null;
  if (localBypass) {
    user = { sub: "local-test", name: "Matthias (test locale)" };
  } else {
    user = await freebuff.getUser();
  }
  if (!user) return { ok: false, status: 401, error: "Accedi con Freebuff per continuare." };

  const db = await getDb();
  let owner = await getSetting(db, "owner_sub");
  if (!owner) {
    await setSetting(db, "owner_sub", user.sub);
    owner = user.sub;
  }
  if (owner !== user.sub) return { ok: false, status: 403, error: "Questo pannello è riservato a Matthias." };
  return { ok: true, user, env, db };
}

export function checkSameOrigin(request: Request, env: AppEnv): boolean {
  const origin = env.APP_ORIGIN ?? process.env.APP_ORIGIN ?? "";
  return isSameOriginRequest(request, origin);
}
