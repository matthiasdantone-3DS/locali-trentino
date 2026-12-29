import { getDb, getVenue } from "@/lib/db";
import { getLoyaltyPrice } from "@/lib/loyalty";
import { renderVenueSite } from "@/lib/siteHtml";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ slug: string }> };

export async function GET(_request: Request, { params }: Context) {
  const { slug } = await params;
  const db = await getDb();
  const venue = await getVenue(db, slug);
  if (!venue) return new Response("Demo non trovata.", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
  const loyaltyPrice = await getLoyaltyPrice(db);
  return new Response(renderVenueSite(venue, "demo", loyaltyPrice), {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      "x-robots-tag": "noindex",
    },
  });
}
