// Rigenera data/venues.seed.json da OpenStreetMap (Overpass API).
// Uso: node scripts/build-seed.mjs
import fs from "node:fs";

const ENDPOINTS = ["https://overpass.private.coffee/api/interpreter", "https://overpass-api.de/api/interpreter"];
const QUERY = `[out:json][timeout:60];
area["ISO3166-2"="IT-TN"]->.a;
(nwr["amenity"~"^(restaurant|bar|cafe|pub|fast_food|ice_cream|biergarten)$"]["name"](area.a););
out center tags;`;

const slugify = (value) =>
  value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
const tag = (tags, ...keys) => {
  for (const key of keys) if (tags[key]?.trim()) return tags[key].trim();
  return "";
};

async function fetchElements() {
  let lastError = "";
  for (const endpoint of ENDPOINTS) {
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded", "user-agent": "LocaliTrentinoBot/1.0" },
        body: "data=" + encodeURIComponent(QUERY),
        signal: AbortSignal.timeout(60000),
      });
      if (!response.ok) { lastError = `Overpass ${endpoint}: ${response.status}`; continue; }
      const data = await response.json();
      if (Array.isArray(data.elements)) return data.elements;
    } catch (error) { lastError = String(error); }
  }
  throw new Error(lastError || "Overpass non raggiungibile");
}

function toVenue(element) {
  const tags = element.tags || {};
  const name = (tags.name || "").trim();
  const city = tag(tags, "addr:city", "addr:suburb") || "Comune da verificare";
  const website = tag(tags, "website", "contact:website", "url");
  return {
    osm_key: `${element.type}/${element.id}`, name, category: tags.amenity || "bar",
    street: tag(tags, "addr:street"), housenumber: tag(tags, "addr:housenumber"), postcode: tag(tags, "addr:postcode"),
    city, phone: tag(tags, "phone", "contact:phone"), email: tag(tags, "email", "contact:email").toLowerCase(),
    website, opening_hours: tag(tags, "opening_hours"),
    lat: element.lat ?? element.center?.lat ?? null, lon: element.lon ?? element.center?.lon ?? null,
    slug: `${slugify(name) || "locale"}-${slugify(city) || "tn"}-${element.id}`,
    website_status: website ? "old" : "none", website_reason: "",
  };
}

async function checkWebsite(venue) {
  let url = venue.website;
  if (!/^https?:\/\//i.test(url)) url = "https://" + url;
  const reasons = [];
  try {
    const response = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(7000), headers: { "user-agent": "Mozilla/5.0 (compatible; LocaliTrentinoBot/1.0)" } });
    if (!response.ok) return { venue, url, reasons: [`risponde con errore ${response.status}`] };
    const html = (await response.text()).slice(0, 200000);
    const lower = html.toLowerCase();
    if (url.startsWith("http://")) reasons.push("non usa HTTPS");
    if (!/<meta[^>]+name=["']?viewport/i.test(html)) reasons.push("non adatto al telefono (manca viewport)");
    const years = [...html.matchAll(/(?:©|&copy;|copyright)[^0-9]{0,30}(20\d\d)/gi)].map((m) => Number(m[1]));
    if (years.length && Math.max(...years) <= 2022) reasons.push(`copyright fermo al ${Math.max(...years)}`);
    if (/under construction|coming soon|sito in costruzione|in allestimento|work in progress/i.test(lower)) reasons.push("sito in costruzione");
    if (html.length < 1200) reasons.push("pagina quasi vuota");
    if (/wordpress\s*[1-4]\.|joomla!?\s*[1-3]\.|frontpage|dreamweaver/i.test(lower)) reasons.push("tecnologia molto vecchia");
  } catch { reasons.push("sito non raggiungibile"); }
  return { venue, url, reasons };
}

const elements = await fetchElements();
const all = elements.filter((element) => element.tags?.name).map(toVenue);
const withEmail = all.filter((venue) => !venue.website && venue.email);
const phoneOnly = all.filter((venue) => !venue.website && !venue.email && venue.phone);
const byCity = new Map();
for (const venue of phoneOnly) {
  if (!byCity.has(venue.city)) byCity.set(venue.city, []);
  if (byCity.get(venue.city).length < 2) byCity.get(venue.city).push(venue);
}
const seed = [...withEmail, ...[...byCity.values()].flat()];

const sites = all.filter((venue) => venue.website);
const dated = [];
let cursor = 0;
await Promise.all(Array.from({ length: 20 }, async () => {
  while (cursor < sites.length) {
    const result = await checkWebsite(sites[cursor++]);
    if (result.reasons.length) {
      result.venue.website_status = "old";
      result.venue.website = result.url;
      result.venue.website_reason = result.reasons.join("; ");
      dated.push(result.venue);
    }
  }
}));
dated.sort((a, b) => b.website_reason.split(";").length - a.website_reason.split(";").length);
const picked = [...dated.filter((venue) => venue.email), ...dated.filter((venue) => !venue.email)].slice(0, 30);
const output = [...withEmail, ...seed.slice(withEmail.length), ...picked];

fs.writeFileSync(new URL("../data/venues.seed.json", import.meta.url), JSON.stringify(output, null, 1));
console.log(`Scritti ${output.length} locali in data/venues.seed.json`);
