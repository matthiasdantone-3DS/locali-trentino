import { requireAdmin } from "@/lib/admin";
import { getVenue } from "@/lib/db";
import { buildExplanation, renderVenueSite } from "@/lib/siteHtml";
import { createZip } from "@/lib/zip";

type Context = { params: Promise<{ slug: string }> };

export async function GET(_request: Request, { params }: Context) {
  const admin = await requireAdmin();
  if (!admin.ok) return Response.json({ error: admin.error }, { status: admin.status });

  const { slug } = await params;
  const venue = await getVenue(admin.db, slug);
  if (!venue) return Response.json({ error: "Locale non trovato" }, { status: 404 });
  if (venue.status !== "accepted") {
    return Response.json({ error: "Il sito definitivo si crea solo dopo un sì del locale." }, { status: 403 });
  }

  const finalUrl = `${(admin.env.APP_ORIGIN ?? "").replace(/\/$/, "")}/sito/${venue.slug}`;
  const zip = createZip([
    { name: "index.html", content: renderVenueSite(venue, "final") },
    { name: "spiegazione.txt", content: buildExplanation(venue, finalUrl) },
  ]);
  return new Response(zip as unknown as BodyInit, {
    headers: {
      "content-type": "application/zip",
      "content-disposition": `attachment; filename="${venue.slug}-sito.zip"`,
      "cache-control": "private, no-store",
    },
  });
}
