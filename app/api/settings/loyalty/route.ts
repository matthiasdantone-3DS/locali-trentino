import { checkSameOrigin, requireAdmin } from "@/lib/admin";
import { setSetting } from "@/lib/db";

export async function POST(request: Request) {
  const admin = await requireAdmin();
  if (!admin.ok) return Response.json({ error: admin.error }, { status: admin.status });
  if (!checkSameOrigin(request, admin.env)) return Response.json({ error: "Origine non valida" }, { status: 403 });

  const payload = (await request.json().catch(() => ({}))) as { price?: unknown };
  const price = String(payload.price ?? "").trim().slice(0, 40);
  if (!price) return Response.json({ error: "Scrivi il prezzo mensile della tessera fedeltà." }, { status: 400 });
  await setSetting(admin.db, "loyalty_price", price);
  return Response.json({ ok: true, price });
}
