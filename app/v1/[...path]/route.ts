import { buildPassPkpass, ensurePassAuthToken, passConfig, siteOrigin } from "@/lib/applePass";
import { getDb, getEnv, getVenue } from "@/lib/db";
import { getLoyaltyCard } from "@/lib/loyalty";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ path: string[] }> };

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { "cache-control": "no-store" } });
}

/** Checks the "ApplePass <token>" header against the pass of this card. */
async function authorize(request: Request, slug: string, passTypeId: string): Promise<Response | null> {
  const env = await getEnv();
  if (String(env.APPLE_PASS_TYPE_ID ?? "").trim() !== passTypeId) return json({ error: "Pass Type ID non valido" }, 401);
  const db = await getDb();
  const card = await getLoyaltyCard(db, slug);
  if (!card) return json({ error: "Pass non trovato" }, 404);
  const token = await ensurePassAuthToken(db, card);
  const header = request.headers.get("authorization") ?? "";
  if (header !== `ApplePass ${token}`) return json({ error: "Non autorizzato" }, 401);
  return null;
}

export async function GET(request: Request, { params }: Context) {
  const segments = (await params).path;
  const url = new URL(request.url);

  // GET /v1/devices/{device}/registrations/{passTypeId}?passesUpdatedSince=...
  if (segments[0] === "devices" && segments[2] === "registrations" && segments.length === 4) {
    const deviceId = segments[1];
    const passTypeId = segments[3];
    const since = url.searchParams.get("passesUpdatedSince") ?? "";
    const db = await getDb();
    const { results } = await db
      .prepare(
        `SELECT r.pass_serial AS serial, c.updated_at AS updated
         FROM pass_registrations r
         JOIN loyalty_cards c ON c.venue_slug = r.pass_serial
         WHERE r.device_id = ? AND r.pass_type_id = ?`,
      )
      .bind(deviceId, passTypeId)
      .all<{ serial: string; updated: string }>();
    const changed = results.filter((row) => !since || row.updated > since);
    if (changed.length === 0) return new Response(null, { status: 204 });
    const lastUpdated = changed.reduce((max, row) => (row.updated > max ? row.updated : max), "");
    return json({ lastUpdated, serialNumbers: changed.map((row) => row.serial) });
  }

  // GET /v1/passes/{passTypeId}/{serialNumber}
  if (segments[0] === "passes" && segments.length === 3) {
    const passTypeId = segments[1];
    const serial = segments[2];
    const denied = await authorize(request, serial, passTypeId);
    if (denied) return denied;
    const env = await getEnv();
    const config = passConfig(env);
    if (!config.ok) return json({ error: "Certificati Apple mancanti" }, 503);
    const db = await getDb();
    const venue = await getVenue(db, serial);
    const card = await getLoyaltyCard(db, serial);
    if (!venue || !card) return json({ error: "Pass non trovato" }, 404);
    const origin = siteOrigin(request, env);
    const lastModified = new Date(card.updated_at).toUTCString();
    const since = request.headers.get("if-modified-since");
    if (since && new Date(since).getTime() >= new Date(card.updated_at).getTime()) {
      return new Response(null, { status: 304, headers: { "last-modified": lastModified } });
    }
    try {
      const pkpass = await buildPassPkpass({
        db,
        venue,
        card,
        cardUrl: `${origin}/tessera/${venue.slug}`,
        origin,
        env,
      });
      return new Response(pkpass as unknown as BodyInit, {
        headers: {
          "content-type": "application/vnd.apple.pkpass",
          "last-modified": lastModified,
          "cache-control": "no-store",
        },
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Errore sconosciuto";
      return json({ error: message }, 500);
    }
  }

  return json({ error: "Endpoint non trovato" }, 404);
}

export async function POST(request: Request, { params }: Context) {
  const segments = (await params).path;

  // POST /v1/log
  if (segments[0] === "log" && segments.length === 1) {
    await request.text().catch(() => "");
    return json({ ok: true });
  }

  // POST /v1/devices/{device}/registrations/{passTypeId}/{serial}
  if (
    segments[0] === "devices" &&
    segments[2] === "registrations" &&
    segments.length === 5 &&
    request.method === "POST"
  ) {
    const deviceId = segments[1];
    const passTypeId = segments[3];
    const serial = segments[4];
    const denied = await authorize(request, serial, passTypeId);
    if (denied) return denied;
    const payload = (await request.json().catch(() => ({}))) as { pushToken?: string };
    const pushToken = String(payload.pushToken ?? "").slice(0, 200);
    const db = await getDb();
    const existing = await db
      .prepare(`SELECT 1 AS found FROM pass_registrations WHERE device_id = ? AND pass_type_id = ? AND pass_serial = ?`)
      .bind(deviceId, passTypeId, serial)
      .first<{ found: number }>();
    if (existing) {
      await db
        .prepare(`UPDATE pass_registrations SET push_token = ? WHERE device_id = ? AND pass_type_id = ? AND pass_serial = ?`)
        .bind(pushToken, deviceId, passTypeId, serial)
        .run();
      return json({ ok: true }, 200);
    }
    await db
      .prepare(
        `INSERT INTO pass_registrations (device_id, pass_type_id, pass_serial, push_token, created_at)
         VALUES (?, ?, ?, ?, ?)`,
      )
      .bind(deviceId, passTypeId, serial, pushToken, new Date().toISOString())
      .run();
    return json({ ok: true }, 201);
  }

  return json({ error: "Endpoint non trovato" }, 404);
}

export async function DELETE(request: Request, { params }: Context) {
  const segments = (await params).path;
  // DELETE /v1/devices/{device}/registrations/{passTypeId}/{serial}
  if (segments[0] === "devices" && segments[2] === "registrations" && segments.length === 5) {
    const deviceId = segments[1];
    const passTypeId = segments[3];
    const serial = segments[4];
    const denied = await authorize(request, serial, passTypeId);
    if (denied) return denied;
    const db = await getDb();
    await db
      .prepare(`DELETE FROM pass_registrations WHERE device_id = ? AND pass_type_id = ? AND pass_serial = ?`)
      .bind(deviceId, passTypeId, serial)
      .run();
    return json({ ok: true });
  }
  return json({ error: "Endpoint non trovato" }, 404);
}
