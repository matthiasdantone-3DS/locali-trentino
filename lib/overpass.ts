import type { SeedVenue } from "./types";

const OVERPASS_ENDPOINTS = [
  "https://overpass.private.coffee/api/interpreter",
  "https://overpass-api.de/api/interpreter",
];

const QUERY = `[out:json][timeout:60];
area["ISO3166-2"="IT-TN"]->.a;
(nwr["amenity"~"^(restaurant|bar|cafe|pub|fast_food|ice_cream|biergarten)$"]["name"](area.a););
out center tags;`;

type OverpassElement = {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
};

export function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
}

function tag(tags: Record<string, string>, ...keys: string[]): string {
  for (const key of keys) if (tags[key]?.trim()) return tags[key].trim();
  return "";
}

function toVenue(element: OverpassElement): SeedVenue {
  const tags = element.tags ?? {};
  const city = tag(tags, "addr:city", "addr:suburb") || "Comune da verificare";
  const name = (tags.name ?? "").trim();
  const website = tag(tags, "website", "contact:website", "url");
  return {
    osm_key: `${element.type}/${element.id}`,
    name,
    category: tags.amenity || "bar",
    street: tag(tags, "addr:street"),
    housenumber: tag(tags, "addr:housenumber"),
    postcode: tag(tags, "addr:postcode"),
    city,
    phone: tag(tags, "phone", "contact:phone"),
    email: tag(tags, "email", "contact:email").toLowerCase(),
    website,
    opening_hours: tag(tags, "opening_hours"),
    lat: element.lat ?? element.center?.lat ?? null,
    lon: element.lon ?? element.center?.lon ?? null,
    slug: `${slugify(name) || "locale"}-${slugify(city) || "tn"}-${element.id}`,
    website_status: website ? "old" : "none",
    website_reason: "",
  };
}

async function fetchOverpass(): Promise<OverpassElement[]> {
  let lastError = "";
  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded", "user-agent": "LocaliTrentinoBot/1.0" },
        body: "data=" + encodeURIComponent(QUERY),
        signal: AbortSignal.timeout(55000),
      });
      if (!response.ok) {
        lastError = `Overpass ${endpoint} ha risposto ${response.status}`;
        continue;
      }
      const data = (await response.json()) as { elements?: OverpassElement[] };
      if (Array.isArray(data.elements)) return data.elements;
      lastError = "Risposta Overpass non valida";
    } catch (error) {
      lastError = error instanceof Error ? error.message : "Errore di rete Overpass";
    }
  }
  throw new Error(lastError || "Overpass non raggiungibile");
}

export async function checkDatedWebsite(website: string): Promise<{ reasons: string[]; url: string }> {
  let url = website;
  if (!/^https?:\/\//i.test(url)) url = "https://" + url;
  const reasons: string[] = [];
  try {
    const response = await fetch(url, {
      redirect: "follow",
      signal: AbortSignal.timeout(7000),
      headers: { "user-agent": "Mozilla/5.0 (compatible; LocaliTrentinoBot/1.0)" },
    });
    if (!response.ok) return { url, reasons: [`risponde con errore ${response.status}`] };
    const html = (await response.text()).slice(0, 200000);
    const lower = html.toLowerCase();
    if (url.startsWith("http://")) reasons.push("non usa HTTPS");
    if (!/<meta[^>]+name=["']?viewport/i.test(html)) reasons.push("non adatto al telefono (manca viewport)");
    const years = [...html.matchAll(/(?:©|&copy;|copyright)[^0-9]{0,30}(20\d\d)/gi)].map((match) => Number(match[1]));
    if (years.length && Math.max(...years) <= 2022) reasons.push(`copyright fermo al ${Math.max(...years)}`);
    if (/under construction|coming soon|sito in costruzione|in allestimento|work in progress/i.test(lower)) {
      reasons.push("sito in costruzione");
    }
    if (html.length < 1200) reasons.push("pagina quasi vuota");
    if (/wordpress\s*[1-4]\.|joomla!?\s*[1-3]\.|frontpage|dreamweaver/i.test(lower)) reasons.push("tecnologia molto vecchia");
  } catch {
    reasons.push("sito non raggiungibile");
  }
  return { url, reasons };
}

/** Finds venues in the whole province of Trento, without a website or with a dated one. */
export async function discoverTrentinoVenues(): Promise<SeedVenue[]> {
  const elements = await fetchOverpass();
  const all = elements.filter((element) => element.tags?.name).map(toVenue);
  const noWebsite = all.filter((venue) => !venue.website);
  const withEmail = noWebsite.filter((venue) => venue.email);
  const withPhone = noWebsite.filter((venue) => !venue.email && venue.phone);
  const candidates = [...withEmail, ...withPhone].slice(0, 350);

  const dated: SeedVenue[] = [];
  const websites = all.filter((venue) => venue.website).slice(0, 30);
  for (const venue of websites) {
    const check = await checkDatedWebsite(venue.website);
    if (check.reasons.length > 0) {
      dated.push({ ...venue, website: check.url, website_status: "old", website_reason: check.reasons.join("; ") });
    }
  }
  return [...candidates, ...dated];
}
