import { checkSameOrigin, requireAdmin } from "@/lib/admin";
import { getVenue } from "@/lib/db";
import { buildEmail, sendEmail } from "@/lib/letter";
import { getLoyaltyPrice } from "@/lib/loyalty";

type Context = { params: Promise<{ slug: string }> };

export async function POST(request: Request, { params }: Context) {
  const admin = await requireAdmin();
  if (!admin.ok) return Response.json({ error: admin.error }, { status: admin.status });
  if (!checkSameOrigin(request, admin.env)) return Response.json({ error: "Origine non valida" }, { status: 403 });

  const { slug } = await params;
  const venue = await getVenue(admin.db, slug);
  if (!venue) return Response.json({ error: "Locale non trovato" }, { status: 404 });
  if (["sent", "sending", "accepted"].includes(venue.status)) {
    return Response.json({ error: "Questa email è già stata inviata o approvata." }, { status: 409 });
  }

  const payload = (await request.json().catch(() => ({}))) as { to?: string; subject?: string; text?: string };
  const to = String(payload.to ?? venue.email ?? "").trim();
  const demoUrl = `${(admin.env.APP_ORIGIN ?? "").replace(/\/$/, "")}/demo/${venue.slug}`;
  const loyaltyPrice = await getLoyaltyPrice(admin.db);
  const suggested = buildEmail(venue, demoUrl, loyaltyPrice);
  const subject = String(payload.subject ?? suggested.subject).trim().slice(0, 200);
  const text = String(payload.text ?? suggested.body).trim().slice(0, 5000);

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
    return Response.json({ error: "Inserisci un indirizzo email valido per il locale." }, { status: 400 });
  }
  if (!subject || !text) return Response.json({ error: "Oggetto e testo sono obbligatori." }, { status: 400 });

  const claim = await admin.db
    .prepare(
      `UPDATE venues SET status = 'sending', email_to = ?, email_subject = ?, email_body = ?, last_error = NULL
       WHERE slug = ? AND status NOT IN ('sent', 'sending', 'accepted')`,
    )
    .bind(to, subject, text, slug)
    .run();
  if (!claim.meta?.changes) return Response.json({ error: "Invio già in corso o già fatto." }, { status: 409 });

  const result = await sendEmail(admin.env, to, subject, text);
  if (!result.ok) {
    await admin.db
      .prepare(`UPDATE venues SET status = ?, last_error = ? WHERE slug = ?`)
      .bind(venue.status === "declined" ? "declined" : "new", result.error ?? "Errore invio", slug)
      .run();
    return Response.json({ error: result.error ?? "Invio non riuscito" }, { status: 502 });
  }

  await admin.db
    .prepare(
      `UPDATE venues SET status = 'sent', sent_at = ?, last_error = NULL,
       email = CASE WHEN email = '' THEN ? ELSE email END WHERE slug = ?`,
    )
    .bind(new Date().toISOString(), to, slug)
    .run();
  return Response.json({ ok: true });
}
