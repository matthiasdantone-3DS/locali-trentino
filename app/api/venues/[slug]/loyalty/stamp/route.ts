import { checkSameOrigin, requireAdmin } from "@/lib/admin";
import { getLoyaltyCard } from "@/lib/loyalty";

type Context = { params: Promise<{ slug: string }> };

export async function POST(request: Request, { params }: Context) {
  const admin = await requireAdmin();
  if (!admin.ok) return Response.json({ error: admin.error }, { status: admin.status });
  if (!checkSameOrigin(request, admin.env)) return Response.json({ error: "Origine non valida" }, { status: 403 });

  const { slug } = await params;
  const payload = (await request.json().catch(() => ({}))) as { action?: string };
  const card = await getLoyaltyCard(admin.db, slug);
  if (!card) return Response.json({ error: "Prima crea la tessera fedeltà dal pannello." }, { status: 404 });
  const now = new Date().toISOString();

  if (payload.action === "reset") {
    await admin.db
      .prepare(`UPDATE loyalty_cards SET stamps = 0, updated_at = ? WHERE venue_slug = ?`)
      .bind(now, slug)
      .run();
    return Response.json({ ok: true, card: await getLoyaltyCard(admin.db, slug) });
  }

  if (card.stamps >= card.stamps_goal) {
    return Response.json(
      { error: "Premio già raggiunto: azzera i timbri per iniziare un nuovo giro." },
      { status: 409 },
    );
  }
  const update = await admin.db
    .prepare(`UPDATE loyalty_cards SET stamps = stamps + 1, updated_at = ? WHERE venue_slug = ? AND stamps < stamps_goal`)
    .bind(now, slug)
    .run();
  if (!update.meta?.changes) {
    return Response.json({ error: "Non è stato possibile aggiungere il timbro." }, { status: 409 });
  }
  return Response.json({ ok: true, card: await getLoyaltyCard(admin.db, slug) });
}
