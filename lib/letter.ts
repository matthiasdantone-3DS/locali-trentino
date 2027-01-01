import { DEFAULT_LOYALTY_PRICE } from "./loyalty";
import type { AppEnv, Venue } from "./types";

export function buildEmail(
  venue: Venue,
  demoUrl: string,
  loyaltyPrice = DEFAULT_LOYALTY_PRICE,
): { subject: string; body: string } {
  const city = venue.city && venue.city !== "Comune da verificare" ? ` di ${venue.city}` : "";
  const hasOldSite = venue.website_status === "old" && venue.website;
  const subject = hasOldSite
    ? `Una nuova demo di sito per ${venue.name}`
    : `Una demo gratuita del sito per ${venue.name}`;
  const firstLine = hasOldSite
    ? `ho visto il sito attuale di ${venue.name}${city} e ne ho preparato uno nuovo, più moderno e adatto al telefono.`
    : `ho preparato una demo gratuita di un sito nuovo per ${venue.name}${city}.`;
  const body = `Buongiorno,
mi chiamo Matthias Dantone e sono uno studente di informatica di Trento.
${firstLine}

Può vederla qui:
${demoUrl}

Nel sito inseriamo questi servizi:
- un sito nuovo e veloce da telefono, con il menu, gli orari, i contatti e la mappa;
- un pulsante per chiamare e un pulsante per le indicazioni stradali;
- una tessera fedeltà digitale per i clienti: un timbro a ogni visita e un premio finale, a ${loyaltyPrice}.

Cosa potremmo aggiungere dentro il suo sito? Se ha un'idea, una richiesta o una funzione che le serve, me la scriva: la aggiungo volentieri.

Se la demo le piace, posso preparare il sito definitivo con i file pronti da usare.
Se non è interessato, mi scusi per il disturbo.

Un saluto,
Matthias Dantone
dantonematthias@icloud.com`;
  return { subject, body };
}

export function emailConfigured(env: AppEnv): boolean {
  const key = env.BREVO_API_KEY ?? "";
  return key.length > 10 && !/inserisci|placeholder|xxx/i.test(key);
}

export async function sendEmail(env: AppEnv, to: string, subject: string, text: string): Promise<{ ok: boolean; error?: string }> {
  if (!emailConfigured(env)) {
    return {
      ok: false,
      error:
        "Invio non collegato: manca il segreto BREVO_API_KEY in Sites → Secrets. Senza chiave l'email non può partire.",
    };
  }
  const sender = env.MAIL_FROM ?? "dantonematthias@icloud.com";
  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": env.BREVO_API_KEY ?? "", "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({
      sender: { name: "Matthias Dantone", email: sender },
      replyTo: { name: "Matthias Dantone", email: sender },
      to: [{ email: to }],
      subject,
      textContent: text,
    }),
  });
  if (response.ok) return { ok: true };
  const detail = await response.text().catch(() => "");
  let message = detail.slice(0, 300);
  try {
    const parsed = JSON.parse(detail) as { message?: string };
    if (parsed.message) message = parsed.message;
  } catch {
    // keep plain text
  }
  return { ok: false, error: `Brevo ha rifiutato l'invio (${response.status}): ${message}` };
}
