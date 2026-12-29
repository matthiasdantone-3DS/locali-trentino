import { checkSameOrigin, requireAdmin } from "@/lib/admin";
import { getVenue } from "@/lib/db";

type Context = { params: Promise<{ slug: string }> };

export async function POST(request: Request, { params }: Context) {
  const admin = await requireAdmin();
  if (!admin.ok) return Response.json({ error: admin.error }, { status: admin.status });
  if (!checkSameOrigin(request, admin.env)) return Response.json({ error: "Origine non valida" }, { status: 403 });

  const { slug } = await params;
  const venue = await getVenue(admin.db, slug);
  if (!venue) return Response.json({ error: "Locale non trovato" }, { status: 404 });

  const payload = (await request.json().catch(() => ({}))) as { reply?: string };
  if (payload.reply !== "yes" && payload.reply !== "no") {
    return Response.json({ error: "Risposta non valida" }, { status: 400 });
  }
  const status = payload.reply === "yes" ? "accepted" : "declined";
  await admin.db
    .prepare(`UPDATE venues SET status = ?, replied_at = ? WHERE slug = ?`)
    .bind(status, new Date().toISOString(), slug)
    .run();
  return Response.json({ ok: true, status });
}
