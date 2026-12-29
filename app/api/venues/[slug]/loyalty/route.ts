import { checkSameOrigin, requireAdmin } from "@/lib/admin";
import { getVenue } from "@/lib/db";
import { cleanColor, getLoyaltyCard, MAX_STAMP_GOAL } from "@/lib/loyalty";
import { venueContent } from "@/lib/venueContent";

type Context = { params: Promise<{ slug: string }> };

export async function POST(request: Request, { params }: Context) {
  const admin = await requireAdmin();
  if (!admin.ok) return Response.json({ error: admin.error }, { status: admin.status });
  if (!checkSameOrigin(request, admin.env)) return Response.json({ error: "Origine non valida" }, { status: 403 });

  const { slug } = await params;
  const venue = await getVenue(admin.db, slug);
  if (!venue) return Response.json({ error: "Locale non trovato" }, { status: 404 });

  const payload = (await request.json().catch(() => ({}))) as {
    stampsGoal?: unknown;
    reward?: unknown;
    color?: unknown;
  };
  const goal = Number(payload.stampsGoal);
  if (!Number.isInteger(goal) || goal < 1 || goal > MAX_STAMP_GOAL) {
    return Response.json({ error: `Il numero di timbri deve essere tra 1 e ${MAX_STAMP_GOAL}.` }, { status: 400 });
  }
  const reward = String(payload.reward ?? "").trim().slice(0, 80);
  if (!reward) return Response.json({ error: "Scrivi il premio finale della tessera." }, { status: 400 });
  const color = cleanColor(String(payload.color ?? ""), venueContent(venue).accent);
  const now = new Date().toISOString();

  const existing = await getLoyaltyCard(admin.db, slug);
  if (existing) {
    await admin.db
      .prepare(
        `UPDATE loyalty_cards SET stamps_goal = ?, stamps = ?, reward = ?, color = ?, updated_at = ? WHERE venue_slug = ?`,
      )
      .bind(goal, Math.min(existing.stamps, goal), reward, color, now, slug)
      .run();
  } else {
    await admin.db
      .prepare(
        `INSERT INTO loyalty_cards (venue_slug, stamps_goal, stamps, reward, color, created_at, updated_at)
         VALUES (?, ?, 0, ?, ?, ?, ?)`,
      )
      .bind(slug, goal, reward, color, now, now)
      .run();
  }

  const card = await getLoyaltyCard(admin.db, slug);
  return Response.json({ ok: true, card });
}
