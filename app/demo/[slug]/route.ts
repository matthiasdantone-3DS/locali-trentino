import { getDb, getVenue } from "@/lib/db";
import { renderVenueSite } from "@/lib/siteHtml";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ slug: string }> };

export async function GET(_request: Request, { params }: Context) {
  const { slug } = await params;
  const venue = await getVenue(await getDb(), slug);
  if (!venue) return new Response("Demo non trovata.", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
  return new Response(renderVenueSite(venue, "demo"), {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      "x-robots-tag": "noindex",
    },
  });
}
