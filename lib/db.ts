import { getCloudflareContext } from "@opennextjs/cloudflare";
import seed from "@/data/venues.seed.json";
import type { AppEnv, SeedVenue, Venue } from "./types";

let schemaReady: Promise<void> | null = null;

export async function getEnv(): Promise<AppEnv> {
  const { env } = await getCloudflareContext({ async: true });
  return env as unknown as AppEnv;
}

export async function getDb() {
  const { DB } = await getEnv();
  if (!schemaReady) {
    schemaReady = initDb(DB).catch((error) => {
      schemaReady = null;
      throw error;
    });
  }
  await schemaReady;
  return DB;
}

async function initDb(db: AppEnv["DB"]) {
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS venues (
        osm_key TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        category TEXT NOT NULL DEFAULT 'bar',
        street TEXT NOT NULL DEFAULT '',
        housenumber TEXT NOT NULL DEFAULT '',
        postcode TEXT NOT NULL DEFAULT '',
        city TEXT NOT NULL DEFAULT '',
        phone TEXT NOT NULL DEFAULT '',
        email TEXT NOT NULL DEFAULT '',
        website TEXT NOT NULL DEFAULT '',
        opening_hours TEXT NOT NULL DEFAULT '',
        lat REAL,
        lon REAL,
        slug TEXT NOT NULL UNIQUE,
        website_status TEXT NOT NULL DEFAULT 'none',
        website_reason TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'new',
        email_subject TEXT,
        email_body TEXT,
        email_to TEXT,
        sent_at TEXT,
        replied_at TEXT,
        last_error TEXT,
        source TEXT NOT NULL DEFAULT 'seed',
        created_at TEXT NOT NULL
      )`,
    )
    .run();
  await db.prepare(`CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)`).run();
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS loyalty_cards (
        venue_slug TEXT PRIMARY KEY,
        stamps_goal INTEGER NOT NULL DEFAULT 10,
        stamps INTEGER NOT NULL DEFAULT 0,
        reward TEXT NOT NULL DEFAULT 'Caffè gratis',
        color TEXT NOT NULL DEFAULT '',
        auth_token TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )`,
    )
    .run();
  await db.prepare(`ALTER TABLE loyalty_cards ADD COLUMN auth_token TEXT`).run().catch(() => undefined);
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS pass_registrations (
        device_id TEXT NOT NULL,
        pass_type_id TEXT NOT NULL,
        pass_serial TEXT NOT NULL,
        push_token TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        PRIMARY KEY (device_id, pass_type_id, pass_serial)
      )`,
    )
    .run();

  const countRow = await db.prepare(`SELECT COUNT(*) AS total FROM venues`).first<{ total: number }>();
  if (!countRow?.total) await insertVenues(db, seed as SeedVenue[], "seed-osm");
}

export async function insertVenues(db: AppEnv["DB"], venues: SeedVenue[], source: string) {
  const now = new Date().toISOString();
  const sql = `INSERT INTO venues
    (osm_key, name, category, street, housenumber, postcode, city, phone, email, website, opening_hours, lat, lon, slug, website_status, website_reason, source, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(osm_key) DO UPDATE SET
      phone = CASE WHEN excluded.phone <> '' THEN excluded.phone ELSE venues.phone END,
      email = CASE WHEN excluded.email <> '' THEN excluded.email ELSE venues.email END,
      website = excluded.website,
      opening_hours = CASE WHEN excluded.opening_hours <> '' THEN excluded.opening_hours ELSE venues.opening_hours END,
      website_status = excluded.website_status,
      website_reason = excluded.website_reason`;

  for (let start = 0; start < venues.length; start += 40) {
    const chunk = venues.slice(start, start + 40);
    const statements = chunk.map((v) =>
      db.prepare(sql).bind(
        v.osm_key, v.name, v.category, v.street || "", v.housenumber || "", v.postcode || "", v.city || "",
        v.phone || "", v.email || "", v.website || "", v.opening_hours || "", v.lat, v.lon, v.slug,
        v.website_status || "none", v.website_reason || "", source, now,
      ),
    );
    await db.batch(statements);
  }
}

export async function listVenues(db: AppEnv["DB"]): Promise<Venue[]> {
  const { results } = await db
    .prepare(
      `SELECT * FROM venues ORDER BY
        CASE status WHEN 'new' THEN 0 WHEN 'sent' THEN 1 WHEN 'accepted' THEN 2 WHEN 'declined' THEN 3 ELSE 4 END,
        CASE WHEN email <> '' THEN 0 ELSE 1 END,
        city COLLATE NOCASE, name COLLATE NOCASE`,
    )
    .all<Venue>();
  return results;
}

export async function getVenue(db: AppEnv["DB"], slug: string): Promise<Venue | null> {
  return db.prepare(`SELECT * FROM venues WHERE slug = ?`).bind(slug).first<Venue>();
}

export async function getSetting(db: AppEnv["DB"], key: string): Promise<string | null> {
  const row = await db.prepare(`SELECT value FROM settings WHERE key = ?`).bind(key).first<{ value: string }>();
  return row?.value ?? null;
}

export async function setSetting(db: AppEnv["DB"], key: string, value: string) {
  await db
    .prepare(`INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`)
    .bind(key, value)
    .run();
}
