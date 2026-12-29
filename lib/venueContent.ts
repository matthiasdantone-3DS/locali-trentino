import type { Venue } from "./types";

export type ContentItem = { name: string; desc: string };

export type VenueContent = {
  slug: string;
  name: string;
  categoryLabel: string;
  emoji: string;
  accent: string;
  soft: string;
  tagline: string;
  city: string;
  address: string;
  phone: string;
  email: string;
  mapSrc: string;
  osmUrl: string;
  about: string;
  listTitle: string;
  listNote: string;
  items: ContentItem[];
  hoursTitle: string;
  hoursNote: string;
  hours: string[];
  websiteStatus: string;
};

export const CATEGORY_LABELS: Record<string, string> = {
  restaurant: "Ristorante",
  bar: "Bar",
  cafe: "Caffè",
  pub: "Pub",
  fast_food: "Fast food",
  ice_cream: "Gelateria",
  biergarten: "Birreria",
};

type CategoryStyle = {
  emoji: string;
  accent: string;
  soft: string;
  tagline: string;
  listTitle: string;
  items: ContentItem[];
};

const STYLES: Record<string, CategoryStyle> = {
  restaurant: {
    emoji: "🍽️",
    accent: "#8a3b12",
    soft: "#fbf1e8",
    tagline: "Cucina e accoglienza a {city}",
    listTitle: "Menu (voci di esempio)",
    items: [
      { name: "Primo del giorno", desc: "Esempio: piatto del territorio, da sostituire con un piatto reale." },
      { name: "Secondo con contorno", desc: "Esempio: carne o pesce con contorno di stagione." },
      { name: "Dolce della casa", desc: "Esempio: dolce preparato in casa." },
    ],
  },
  bar: {
    emoji: "☕",
    accent: "#7a2e1d",
    soft: "#fdf2ee",
    tagline: "Il tuo punto di ritrovo a {city}",
    listTitle: "Servizi (esempi)",
    items: [
      { name: "Colazione", desc: "Esempio: caffè, cappuccino e brioche." },
      { name: "Pausa pranzo", desc: "Esempio: panini e piatti veloci." },
      { name: "Aperitivo", desc: "Esempio: bevande e tagliere da condividere." },
    ],
  },
  cafe: {
    emoji: "☕",
    accent: "#7a2e1d",
    soft: "#fdf2ee",
    tagline: "Caffè e pausa dolce a {city}",
    listTitle: "Servizi (esempi)",
    items: [
      { name: "Caffetteria", desc: "Esempio: caffè, cappuccino e tè." },
      { name: "Pasticceria", desc: "Esempio: brioche e dolci del giorno." },
      { name: "Pausa pranzo", desc: "Esempio: panini e insalate." },
    ],
  },
  pub: {
    emoji: "🍺",
    accent: "#5a3a12",
    soft: "#faf4e6",
    tagline: "Birra e buona compagnia a {city}",
    listTitle: "Proposte (esempi)",
    items: [
      { name: "Birre alla spina", desc: "Esempio: selezione di birre artigianali." },
      { name: "Taglieri", desc: "Esempio: tagliere di salumi e formaggi." },
      { name: "Panini", desc: "Esempio: panini farciti e piatti veloci." },
    ],
  },
  biergarten: {
    emoji: "🍻",
    accent: "#4f5a1a",
    soft: "#f4f7e8",
    tagline: "Birra all'aperto a {city}",
    listTitle: "Proposte (esempi)",
    items: [
      { name: "Birre alla spina", desc: "Esempio: selezione di birre artigianali." },
      { name: "Grigliate", desc: "Esempio: piatti caldi e specialità alla griglia." },
      { name: "Aperitivo", desc: "Esempio: bevande e stuzzichini." },
    ],
  },
  fast_food: {
    emoji: "🍔",
    accent: "#8f2b1f",
    soft: "#fdf0ec",
    tagline: "Veloce e buono a {city}",
    listTitle: "Menu (voci di esempio)",
    items: [
      { name: "Menu del giorno", desc: "Esempio: piatto unico con bibita." },
      { name: "Panini e piadine", desc: "Esempio: farciture della casa." },
      { name: "Fritti", desc: "Esempio: patatine e fritti misti." },
    ],
  },
  ice_cream: {
    emoji: "🍨",
    accent: "#9a4a6b",
    soft: "#fdf0f5",
    tagline: "Gelato artigianale a {city}",
    listTitle: "Gusti e servizi (esempi)",
    items: [
      { name: "Gusti classici", desc: "Esempio: crema, cioccolato, nocciola." },
      { name: "Gusti di stagione", desc: "Esempio: frutta fresca e gusti del mese." },
      { name: "Coppette e coni", desc: "Esempio: coppette, coni e granite." },
    ],
  },
};

const DEFAULT_STYLE: CategoryStyle = STYLES.bar;

export function venueContent(venue: Venue): VenueContent {
  const style = STYLES[venue.category] ?? DEFAULT_STYLE;
  const city = venue.city && venue.city !== "Comune da verificare" ? venue.city : "Trentino";
  const address = [venue.street, venue.housenumber].filter(Boolean).join(" ") + (venue.postcode ? `, ${venue.postcode}` : "");
  const fullAddress = [address, city].filter(Boolean).join(" · ");
  const hasCoords = typeof venue.lat === "number" && typeof venue.lon === "number" && venue.lat !== 0;
  const lon = venue.lon ?? 0;
  const lat = venue.lat ?? 0;
  const mapSrc = hasCoords
    ? `https://www.openstreetmap.org/export/embed.html?bbox=${(lon - 0.004).toFixed(5)}%2C${(lat - 0.0025).toFixed(5)}%2C${(lon + 0.004).toFixed(5)}%2C${(lat + 0.0025).toFixed(5)}&layer=mapnik&marker=${lat}%2C${lon}`
    : "";
  const osmLines = venue.opening_hours
    ? venue.opening_hours.split(";").map((line) => line.trim()).filter(Boolean)
    : [];
  const hours =
    osmLines.length > 0
      ? osmLines
      : ["Lunedì: chiuso (esempio)", "Martedì–Domenica: 12:00–15:00 e 19:00–23:00 (esempio)"];

  return {
    slug: venue.slug,
    name: venue.name,
    categoryLabel: CATEGORY_LABELS[venue.category] ?? "Locale",
    emoji: style.emoji,
    accent: style.accent,
    soft: style.soft,
    tagline: style.tagline.replace("{city}", city),
    city,
    address: fullAddress || city,
    phone: venue.phone,
    email: venue.email,
    mapSrc,
    osmUrl: `https://www.openstreetmap.org/${venue.osm_key}`,
    about: `Testo di esempio: qui ${venue.name} può raccontare la propria storia, i piatti o l'atmosfera del locale. Da personalizzare con contenuti reali.`,
    listTitle: style.listTitle,
    listNote: "Voci segnaposto: non sono il menu o i servizi reali del locale.",
    items: style.items,
    hoursTitle: osmLines.length > 0 ? "Orari (da OpenStreetMap)" : "Orari (esempio)",
    hoursNote:
      osmLines.length > 0
        ? "Orari pubblicati su OpenStreetMap: da verificare con il locale."
        : "Orari segnaposto: da sostituire con gli orari reali.",
    hours,
    websiteStatus:
      venue.website_status === "old" && venue.website_reason
        ? `Sito attuale datato: ${venue.website_reason}`
        : "Senza sito web",
  };
}
