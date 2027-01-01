import { getDb, getEnv, getVenue } from "@/lib/db";
import { cleanColor, DEFAULT_REWARD, DEFAULT_STAMP_GOAL, getLoyaltyCard, getLoyaltyPrice } from "@/lib/loyalty";
import { renderVenueSite } from "@/lib/siteHtml";
import { venueContent } from "@/lib/venueContent";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ slug: string }> };

export async function GET(request: Request, { params }: Context) {
  const { slug } = await params;
  const db = await getDb();
  const venue = await getVenue(db, slug);
  if (!venue) return new Response("Demo non trovata.", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
  const loyaltyPrice = await getLoyaltyPrice(db);
  const env = await getEnv();
  const origin = (env.APP_ORIGIN ?? "").replace(/\/$/, "") || new URL(request.url).origin;
  const card = await getLoyaltyCard(db, slug);
  const accent = venueContent(venue).accent;
  const demoCard = card
    ? {
        stampsGoal: card.stamps_goal,
        stamps: card.stamps,
        reward: card.reward || DEFAULT_REWARD,
        color: cleanColor(card.color, accent),
        cardUrl: `${origin}/tessera/${venue.slug}`,
      }
    : {
        stampsGoal: DEFAULT_STAMP_GOAL,
        stamps: 3,
        reward: DEFAULT_REWARD,
        color: accent,
        cardUrl: `${origin}/tessera/${venue.slug}`,
      };
  return new Response(renderVenueSite(venue, "demo", loyaltyPrice, demoCard), {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      "x-robots-tag": "noindex",
    },
  });
}
