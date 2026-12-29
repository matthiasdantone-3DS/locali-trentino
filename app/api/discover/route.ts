import { checkSameOrigin, requireAdmin } from "@/lib/admin";
import { insertVenues } from "@/lib/db";
import { discoverTrentinoVenues } from "@/lib/overpass";

export async function POST(request: Request) {
  const admin = await requireAdmin();
  if (!admin.ok) return Response.json({ error: admin.error }, { status: admin.status });
  if (!checkSameOrigin(request, admin.env)) return Response.json({ error: "Origine non valida" }, { status: 403 });

  try {
    const venues = await discoverTrentinoVenues();
    await insertVenues(admin.db, venues, "openstreetmap");
    const withEmail = venues.filter((venue) => venue.email).length;
    return Response.json({
      ok: true,
      found: venues.length,
      withEmail,
      message: `Trovati ${venues.length} locali da OpenStreetMap (${withEmail} con email pubblica).`,
    });
  } catch (error) {
    return Response.json(
      { error: `Ricerca OpenStreetMap non riuscita: ${error instanceof Error ? error.message : "errore sconosciuto"}` },
      { status: 502 },
    );
  }
}
