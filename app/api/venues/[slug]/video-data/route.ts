import { requireAdmin } from "@/lib/admin";
import { getVenue } from "@/lib/db";
import { venueContent } from "@/lib/venueContent";

type Context = { params: Promise<{ slug: string }> };

export async function GET(_request: Request, { params }: Context) {
  const admin = await requireAdmin();
  if (!admin.ok) return Response.json({ error: admin.error }, { status: admin.status });

  const { slug } = await params;
  const venue = await getVenue(admin.db, slug);
  if (!venue) return Response.json({ error: "Locale non trovato" }, { status: 404 });
  const content = venueContent(venue);
  return Response.json(
    {
      slug: content.slug,
      name: content.name,
      categoryLabel: content.categoryLabel,
      emoji: content.emoji,
      accent: content.accent,
      soft: content.soft,
      city: content.city,
      address: content.address,
      phone: content.phone,
      email: content.email,
      about: content.about,
      listTitle: content.listTitle,
      listNote: content.listNote,
      items: content.items,
      hoursTitle: content.hoursTitle,
      hours: content.hours,
      websiteStatus: content.websiteStatus,
    },
    { headers: { "cache-control": "private, no-store" } },
  );
}
