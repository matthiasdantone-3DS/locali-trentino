import { buildPassPkpass, passConfig, siteOrigin } from "@/lib/applePass";
import { getDb, getEnv, getVenue } from "@/lib/db";
import { getLoyaltyCard } from "@/lib/loyalty";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ slug: string }> };

export async function GET(request: Request, { params }: Context) {
  const { slug } = await params;
  const db = await getDb();
  const venue = await getVenue(db, slug);
  if (!venue) {
    return new Response("Locale non trovato.", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
  }
  const card = await getLoyaltyCard(db, slug);
  if (!card) {
    return new Response("Tessera fedeltà non ancora attiva per questo locale.", {
      status: 404,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  }
  const env = await getEnv();
  const config = passConfig(env);
  if (!config.ok) {
    return new Response(
      "Pass Apple Wallet non ancora disponibile: mancano i certificati Apple nel sito.",
      { status: 503, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } },
    );
  }
  const origin = siteOrigin(request, env);
  try {
    const pkpass = await buildPassPkpass({
      db,
      venue,
      card,
      cardUrl: `${origin}/tessera/${venue.slug}`,
      origin,
      env,
    });
    return new Response(pkpass as unknown as BodyInit, {
      headers: {
        "content-type": "application/vnd.apple.pkpass",
        "content-disposition": `attachment; filename="${venue.slug}.pkpass"`,
        "cache-control": "no-store",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Errore sconosciuto";
    return new Response(`Non è stato possibile creare il pass: ${message}`, {
      status: 500,
      headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
    });
  }
}
