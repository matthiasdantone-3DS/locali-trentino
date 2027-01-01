import { cleanColor, DEFAULT_LOYALTY_PRICE, DEFAULT_REWARD, DEFAULT_STAMP_GOAL, initials, qrSvg } from "./loyalty";
import type { Venue } from "./types";
import { venueContent } from "./venueContent";

export function esc(value: string | number | null | undefined): string {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function telHref(phone: string): string {
  return "tel:" + phone.replace(/[^+\d]/g, "");
}

export type DemoLoyaltyCard = {
  stampsGoal: number;
  stamps: number;
  reward: string;
  color: string;
  cardUrl: string;
};

/** Builds one complete, standalone HTML file for the demo or the final site. */
export function renderVenueSite(
  venue: Venue,
  mode: "demo" | "final",
  loyaltyPrice = DEFAULT_LOYALTY_PRICE,
  demoCard?: DemoLoyaltyCard,
): string {
  const c = venueContent(venue);
  const isDemo = mode === "demo";
  const card = demoCard ?? {
    stampsGoal: DEFAULT_STAMP_GOAL,
    stamps: 3,
    reward: DEFAULT_REWARD,
    color: c.accent,
    cardUrl: "",
  };
  const cardColor = cleanColor(card.color, c.accent);
  const cardGoal = Math.max(1, Math.min(30, card.stampsGoal));
  const cardStamps = Math.max(0, Math.min(cardGoal, card.stamps));
  const cardSlots = Array.from({ length: cardGoal }, (_, index) => index < cardStamps);
  const demoCardHtml = `<section id="tessera" class="demo-loyalty">
    <h2>Tessera fedeltà</h2>
    <span class="note">Esempio: è la tessera che vedrebbe il cliente sul telefono. I timbri si aggiungono a ogni visita.</span>
    <div class="demo-loyalty-card" style="--card-color: ${cardColor}">
      <div class="demo-loyalty-head">
        <div class="demo-loyalty-logo" aria-hidden="true">${esc(initials(c.name))}</div>
        <div>
          <p class="demo-loyalty-kicker">Tessera fedeltà</p>
          <strong>${esc(c.name)}</strong>
          <span class="demo-loyalty-city">${esc(c.city)}</span>
        </div>
      </div>
      <div class="demo-loyalty-stamps" aria-label="${cardStamps} timbri su ${cardGoal}">
        ${cardSlots.map((filled, index) => `<span class="demo-loyalty-stamp${filled ? " filled" : ""}">${filled ? "✓" : index + 1}</span>`).join("")}
      </div>
      <p class="demo-loyalty-progress">${cardStamps} timbri su ${cardGoal}</p>
      <p class="demo-loyalty-reward${cardStamps >= cardGoal ? " full" : ""}">${cardStamps >= cardGoal ? `Premio raggiunto: ${esc(card.reward)}` : `Premio: ${esc(card.reward)}`}</p>
      ${card.cardUrl ? `<div class="demo-loyalty-qr" aria-label="QR della tessera">${qrSvg(card.cardUrl)}</div><p class="demo-loyalty-hint">QR della tessera: il cliente lo mostra al locale a ogni visita.</p>` : ""}
    </div>
  </section>`;
  const topBar = isDemo
    ? `<div class="topbar">DEMO non ufficiale · i contenuti segnati come «esempio» sono segnaposto</div>`
    : `<div class="topbar final">BOZZA del sito definitivo · menu, testi e orari di esempio da confermare con il locale</div>`;

  const hoursRows =
    venue.opening_hours.trim().length > 0
      ? c.hours.map((line) => `<li>${esc(line)}</li>`).join("")
      : c.hours.map((line) => `<li>${esc(line)}</li>`).join("");

  return `<!doctype html>
<html lang="it">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${esc(c.name)} · ${esc(c.categoryLabel)} a ${esc(c.city)}</title>
<meta name="description" content="${esc(c.name)}, ${esc(c.categoryLabel)} a ${esc(c.city)}. Demo del sito con menu, orari, indirizzo e contatti.">
<style>
  :root { --accent: ${c.accent}; --soft: ${c.soft}; --ink: #241c16; --muted: #6d6259; --line: #e8ded3; --white: #fffdfb; }
  * { box-sizing: border-box; }
  html { scroll-behavior: smooth; }
  body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: var(--ink); background: var(--white); line-height: 1.55; }
  img { max-width: 100%; }
  a { color: var(--accent); }
  .topbar { background: #241c16; color: #fff; font-size: 13px; font-weight: 600; text-align: center; padding: 10px 16px; letter-spacing: .2px; }
  .topbar.final { background: var(--accent); }
  .wrap { max-width: 900px; margin: 0 auto; padding: 0 20px; }
  header.hero { background: linear-gradient(160deg, var(--soft) 0%, #fff 70%); padding: 34px 0 26px; }
  .badge { display: inline-block; background: var(--accent); color: #fff; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: .8px; padding: 6px 12px; border-radius: 999px; }
  h1 { font-size: clamp(34px, 7vw, 56px); line-height: 1.05; margin: 16px 0 8px; letter-spacing: -1.2px; }
  .tagline { color: var(--muted); font-size: 19px; margin: 0 0 22px; }
  .hero-photo { background: var(--soft); border: 2px dashed var(--accent); border-radius: 24px; min-height: 210px; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 24px; margin: 22px 0; }
  .hero-photo .emoji { font-size: 58px; line-height: 1; }
  .hero-photo p { margin: 12px 0 0; color: var(--muted); font-size: 14px; max-width: 380px; }
  .hero-photo strong { display: block; color: var(--ink); font-size: 16px; margin-top: 6px; }
  .btns { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 8px; }
  .btn { display: inline-block; background: var(--accent); color: #fff; text-decoration: none; font-weight: 700; padding: 13px 20px; border-radius: 12px; font-size: 16px; }
  .btn.ghost { background: #fff; color: var(--accent); border: 2px solid var(--accent); }
  .quick { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 12px; padding: 22px 0 8px; }
  .quick div { background: var(--soft); border-radius: 14px; padding: 14px 16px; font-size: 15px; }
  .quick b { display: block; font-size: 12px; text-transform: uppercase; letter-spacing: .7px; color: var(--accent); margin-bottom: 2px; }
  .loyalty-offer { display: flex; gap: 12px; align-items: flex-start; background: #fff; border: 2px solid var(--accent); border-radius: 16px; padding: 14px 16px; margin: 16px 0 0; font-size: 15px; }
  .loyalty-offer .icon { font-size: 26px; line-height: 1; }
  .loyalty-offer b { display: block; font-size: 16px; }
  .loyalty-offer span.txt { color: var(--muted); }
  .demo-loyalty-card { max-width: 420px; margin: 14px auto 0; background: #fff; border: 1px solid var(--line); border-top: 10px solid var(--card-color, var(--accent)); border-radius: 24px; padding: 20px 18px 22px; box-shadow: 0 10px 26px rgba(36, 28, 22, 0.1); }
  .demo-loyalty-head { display: flex; gap: 12px; align-items: center; }
  .demo-loyalty-logo { width: 58px; height: 58px; border-radius: 16px; background: var(--card-color, var(--accent)); color: #fff; font-weight: 800; font-size: 22px; display: flex; align-items: center; justify-content: center; flex: none; }
  .demo-loyalty-kicker { margin: 0; font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: .8px; color: var(--card-color, var(--accent)); }
  .demo-loyalty-head strong { display: block; font-size: 22px; line-height: 1.15; }
  .demo-loyalty-city { color: var(--muted); font-size: 13px; }
  .demo-loyalty-stamps { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; margin: 18px 0 8px; }
  .demo-loyalty-stamp { aspect-ratio: 1; border-radius: 50%; border: 2px dashed #d8cec3; display: flex; align-items: center; justify-content: center; color: #b3a79b; font-size: 12px; font-weight: 700; background: #fbf8f4; }
  .demo-loyalty-stamp.filled { border: 2px solid var(--card-color, var(--accent)); background: var(--card-color, var(--accent)); color: #fff; font-size: 17px; }
  .demo-loyalty-progress { margin: 0; text-align: center; font-size: 13px; color: var(--muted); }
  .demo-loyalty-reward { margin: 10px 0 0; text-align: center; font-weight: 800; color: var(--card-color, var(--accent)); background: #faf6f1; border-radius: 12px; padding: 10px 12px; font-size: 15px; }
  .demo-loyalty-reward.full { background: var(--card-color, var(--accent)); color: #fff; }
  .demo-loyalty-qr { width: 190px; max-width: 100%; margin: 16px auto 8px; padding: 10px; background: #fff; border: 1px solid var(--line); border-radius: 16px; }
  .demo-loyalty-qr svg { display: block; width: 100%; height: auto; }
  .demo-loyalty-hint { margin: 0; text-align: center; font-size: 12px; color: var(--muted); }
  section { padding: 30px 0 6px; }
  section h2 { font-size: 28px; margin: 0 0 6px; letter-spacing: -.5px; }
  .note { display: inline-block; background: #fff6e5; color: #7a4b00; border: 1px solid #f0d9a8; border-radius: 8px; padding: 6px 10px; font-size: 13px; margin: 4px 0 14px; }
  p.about { font-size: 17px; color: #3d332b; background: var(--soft); border-left: 4px solid var(--accent); padding: 16px 18px; border-radius: 0 12px 12px 0; margin: 12px 0 0; }
  .cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 14px; margin-top: 14px; }
  .card { border: 1px solid var(--line); border-radius: 16px; padding: 18px; background: #fff; }
  .card h3 { margin: 0 0 6px; font-size: 19px; }
  .card p { margin: 0; color: var(--muted); font-size: 15px; }
  .card .tag { display: inline-block; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .6px; color: var(--accent); background: var(--soft); padding: 3px 8px; border-radius: 999px; margin-bottom: 8px; }
  ul.hours { list-style: none; padding: 0; margin: 12px 0 0; border: 1px solid var(--line); border-radius: 16px; overflow: hidden; }
  ul.hours li { padding: 12px 16px; border-bottom: 1px solid var(--line); font-size: 16px; }
  ul.hours li:last-child { border-bottom: 0; }
  .map { width: 100%; height: 320px; border: 0; border-radius: 16px; margin-top: 14px; background: var(--soft); }
  .contact-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 12px; margin-top: 14px; }
  .contact-grid a, .contact-grid div { display: block; border: 1px solid var(--line); border-radius: 14px; padding: 14px 16px; text-decoration: none; background: #fff; color: var(--ink); font-weight: 600; }
  .contact-grid b { display: block; font-size: 12px; text-transform: uppercase; letter-spacing: .7px; color: var(--accent); margin-bottom: 2px; }
  footer { margin-top: 40px; background: #241c16; color: #e9e1d8; padding: 28px 0; font-size: 14px; }
  footer a { color: #fff; font-weight: 600; }
  footer p { margin: 6px 0; }
  @media (max-width: 520px) { .wrap { padding: 0 16px; } header.hero { padding-top: 24px; } }
</style>
</head>
<body>
${topBar}
<header class="hero">
  <div class="wrap">
    <span class="badge">${esc(c.categoryLabel)} · ${esc(c.city)}</span>
    <h1>${esc(c.name)}</h1>
    <p class="tagline">${esc(c.tagline)}</p>
    <div class="hero-photo">
      <span class="emoji" aria-hidden="true">${c.emoji}</span>
      <p><strong>Foto di esempio</strong>Segnaposto: qui va una foto vera del locale.</p>
    </div>
    <div class="btns">
      ${c.phone ? `<a class="btn" href="${esc(telHref(c.phone))}">Chiama ${esc(c.phone)}</a>` : ""}
      ${c.mapSrc ? `<a class="btn ghost" target="_blank" rel="noopener" href="${esc(c.osmUrl)}">Indicazioni sulla mappa</a>` : ""}
    </div>
  </div>
</header>

<div class="wrap">
  <div class="quick">
    <div><b>Indirizzo</b>${esc(c.address)}</div>
    <div><b>${esc(c.hoursTitle)}</b>${esc(c.hours[0])}${c.hours.length > 1 ? " · …" : ""}</div>
    ${c.phone ? `<div><b>Telefono</b>${esc(c.phone)}</div>` : ""}
  </div>
  ${isDemo ? `<div class="loyalty-offer"><span class="icon" aria-hidden="true">🎟️</span><div><b>Tessera fedeltà digitale</b><span class="txt">Oltre al sito, si può avere la tessera fedeltà per i clienti: un timbro a ogni visita e un premio finale, a ${esc(loyaltyPrice)}.</span></div></div>` : ""}
  ${isDemo ? demoCardHtml : ""}

  <section id="chi-siamo">
    <h2>Chi siamo</h2>
    <span class="note">Testo di esempio</span>
    <p class="about">${esc(c.about)}</p>
  </section>

  <section id="menu">
    <h2>${esc(c.listTitle)}</h2>
    <span class="note">${esc(c.listNote)}</span>
    <div class="cards">
      ${c.items
        .map(
          (item) => `<div class="card"><span class="tag">Esempio</span><h3>${esc(item.name)}</h3><p>${esc(item.desc)}</p></div>`,
        )
        .join("")}
    </div>
  </section>

  <section id="orari">
    <h2>${esc(c.hoursTitle)}</h2>
    <span class="note">${esc(c.hoursNote)}</span>
    <ul class="hours">${hoursRows}</ul>
  </section>

  <section id="dove">
    <h2>Dove siamo</h2>
    <p>${esc(c.address)}</p>
    ${c.mapSrc ? `<iframe class="map" title="Mappa di ${esc(c.name)}" loading="lazy" src="${esc(c.mapSrc)}"></iframe>` : `<div class="hero-photo"><p><strong>Mappa non disponibile</strong>Coordinate mancanti nei dati pubblici.</p></div>`}
  </section>

  <section id="contatti">
    <h2>Contatti</h2>
    <div class="contact-grid">
      ${c.phone ? `<a href="${esc(telHref(c.phone))}"><b>Telefono</b>${esc(c.phone)}</a>` : `<div><b>Telefono</b>Non pubblicato</div>`}
      ${c.email ? `<a href="mailto:${esc(c.email)}"><b>Email</b>${esc(c.email)}</a>` : `<div><b>Email</b>Non pubblicata</div>`}
      <a target="_blank" rel="noopener" href="${esc(c.osmUrl)}"><b>Posizione</b>Apri su OpenStreetMap</a>
    </div>
  </section>
</div>

<footer>
  <div class="wrap">
    <p><strong>${esc(c.name)}</strong> · ${esc(c.categoryLabel)} a ${esc(c.city)}</p>
    <p>${isDemo ? "Demo gratuita creata da Matthias Dantone. Sito non ufficiale: i contenuti di esempio non sono dati reali del locale." : "Bozza del sito preparata da Matthias Dantone. I contenuti di esempio vanno confermati con il locale prima della pubblicazione."}</p>
    <p>Dati del locale: OpenStreetMap (© autori OpenStreetMap, ODbL). <a href="${esc(c.osmUrl)}" target="_blank" rel="noopener">Vedi la scheda</a></p>
  </div>
</footer>
</body>
</html>`;
}

/** Text explanation included in the download ZIP and shown on the panel. */
export function buildExplanation(venue: Venue, finalUrl: string): string {
  const c = venueContent(venue);
  return `SPIEGAZIONE SEMPLICE DEL SITO — ${c.name}
============================================

Cos'è questo sito
È un sito di una sola pagina, pronto per il telefono e per il computer.
Si apre con il nome del locale, la categoria e il comune.
Poi ci sono: Chi siamo, ${c.listTitle}, orari, mappa, contatti.

Cosa c'è dentro il file ZIP
- index.html: il sito completo. Non servono altri file per pubblicarlo.
- spiegazione.txt: questo testo.

Come pubblicarlo (in pochi minuti)
1. Il file index.html contiene già tutto (grafica, testi, mappa e collegamenti).
2. Si può pubblicare su un servizio gratuito come Netlify Drop, Cloudflare Pages o GitHub Pages:
   - Netlify Drop: si apre https://app.netlify.com/drop e si trascina il file index.html (o la cartella).
   - GitHub Pages: si carica index.html in un repository pubblico e si attiva Pages.
3. Dopo la pubblicazione si può collegare un nome a dominio del locale, se esiste.

Cosa è di esempio e va personalizzato
- Menu e servizi: le voci sono segnaposto, non sono il menu reale.
- Testo "Chi siamo": è un testo di esempio.
- Orari: ${venue.opening_hours ? "arrivano da OpenStreetMap e vanno verificati con il locale." : "sono di esempio."}
- Foto: c'è un segnaposto, va aggiunta una foto vera del locale.
- Contatti e indirizzo: arrivano da OpenStreetMap; vanno verificati.

Dati del locale usati
- Indirizzo: ${c.address}
- Telefono: ${c.phone || "non pubblicato"}
- Email: ${c.email || "non pubblicata"}
- Sito web attuale: ${venue.website || "nessuno"}
- Scheda OpenStreetMap: ${c.osmUrl}

Link alla bozza online: ${finalUrl}

Video demo
Nella scheda del locale, nel pannello di controllo, c'è il pulsante "Genera video demo".
Registra una scorrimento animato del sito definitivo e lo salva come video da inviare al locale.

Sito realizzato da Matthias Dantone — dantonematthias@icloud.com
Dati del locale: OpenStreetMap (© autori OpenStreetMap, ODbL).
`;
}
