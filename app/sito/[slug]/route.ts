import { getDb, getVenue } from "@/lib/db";
import { renderVenueSite } from "@/lib/siteHtml";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ slug: string }> };

export async function GET(_request: Request, { params }: Context) {
  const { slug } = await params;
  const venue = await getVenue(await getDb(), slug);
  if (!venue || venue.status !== "accepted") {
    return new Response("Sito definitivo non ancora disponibile.", {
      status: 404,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  }
  return new Response(renderVenueSite(venue, "final"), {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      "x-robots-tag": "noindex",
    },
  });
}
