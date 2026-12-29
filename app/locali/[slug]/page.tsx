import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin";
import { getVenue } from "@/lib/db";
import { buildEmail, emailConfigured } from "@/lib/letter";
import { getLoyaltyCard, getLoyaltyPrice } from "@/lib/loyalty";
import { buildExplanation } from "@/lib/siteHtml";
import type { Venue } from "@/lib/types";
import { CATEGORY_LABELS, venueContent } from "@/lib/venueContent";
import ApprovalPanel from "./ApprovalPanel";
import LoyaltyPanel from "./LoyaltyPanel";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export default async function VenuePage({ params }: Props) {
  const admin = await requireAdmin();
  if (!admin.ok) {
    return (
      <main className="shell">
        <div className="gate">
          <div className="card">
            <h1>Scheda locale</h1>
            <p className="muted">Accedi con Freebuff per vedere questa scheda.</p>
            {admin.status === 401 ? (
              <a className="btn" href="/auth/freebuff/signin?returnTo=/">
                Accedi con Freebuff
              </a>
            ) : null}
          </div>
        </div>
      </main>
    );
  }

  const { slug } = await params;
  const venue = await getVenue(admin.db, slug);
  if (!venue) notFound();

  const origin = (admin.env.APP_ORIGIN ?? "").replace(/\/$/, "");
  const demoUrl = `${origin}/demo/${venue.slug}`;
  const finalUrl = `${origin}/sito/${venue.slug}`;
  const loyaltyPrice = await getLoyaltyPrice(admin.db);
  const loyaltyCard = await getLoyaltyCard(admin.db, venue.slug);
  const loyaltyUrl = `${origin}/tessera/${venue.slug}`;
  const suggested = buildEmail(venue, demoUrl, loyaltyPrice);
  const explanation = venue.status === "accepted" ? buildExplanation(venue, finalUrl) : "";
  const content = venueContent(venue);
  const emailReady = emailConfigured(admin.env);

  return (
    <main className="shell">
      <div className="topbar">
        <a className="brand" href="/">
          ← Locali <span>Trentino</span>
        </a>
        <div className="who">
          <span>{admin.user.name ?? admin.user.email ?? "Matthias"}</span>
          <form method="post" action="/auth/freebuff/signout">
            <button className="btn ghost small" type="submit">
              Esci
            </button>
          </form>
        </div>
      </div>

      <div className="card">
        <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <h1>{venue.name}</h1>
            <p className="muted" style={{ margin: 0 }}>
              {CATEGORY_LABELS[venue.category] ?? "Locale"} · {content.address}
            </p>
          </div>
        </div>
        <dl className="kv" style={{ marginTop: 14 }}>
          <dt>Telefono</dt>
          <dd>{venue.phone || <span className="muted">non pubblicato</span>}</dd>
          <dt>Email</dt>
          <dd>{venue.email || <span className="muted">non pubblicata (inseriscila sotto prima di inviare)</span>}</dd>
          <dt>Sito attuale</dt>
          <dd>
            {venue.website_status === "old" && venue.website ? (
              <>
                <a href={venue.website} target="_blank" rel="noopener noreferrer">
                  {venue.website}
                </a>{" "}
                <span className="small muted">· {venue.website_reason}</span>
              </>
            ) : (
              <span className="muted">nessuno (senza sito web)</span>
            )}
          </dd>
          <dt>Orari (OSM)</dt>
          <dd>{venue.opening_hours || <span className="muted">non pubblicati</span>}</dd>
          <dt>Fonte</dt>
          <dd>
            <a href={content.osmUrl} target="_blank" rel="noopener noreferrer">
              OpenStreetMap · {venue.osm_key}
            </a>{" "}
            <span className="small muted">· dati pubblici, da verificare</span>
          </dd>
        </dl>
      </div>

      <div className="detail-grid">
        <section className="card preview">
          <div className="row" style={{ justifyContent: "space-between", marginBottom: 10 }}>
            <h2 style={{ margin: 0 }}>Demo del sito</h2>
            <a className="btn ghost small" href={demoUrl} target="_blank" rel="noopener">
              Apri demo in una nuova scheda
            </a>
          </div>
          <p className="small muted">
            Anteprima dal telefono. Menu, testi e orari non presenti nei dati pubblici sono segnati come «esempio».
          </p>
          <iframe title={`Demo di ${venue.name}`} src={demoUrl} loading="lazy" />
        </section>

        <section>
          <ApprovalPanel
            venue={venue as Venue}
            suggested={suggested}
            emailReady={emailReady}
            demoUrl={demoUrl}
            finalUrl={finalUrl}
            explanation={explanation}
          />
        </section>
      </div>

      <LoyaltyPanel venue={venue as Venue} card={loyaltyCard} cardUrl={loyaltyUrl} defaultColor={content.accent} />
    </main>
  );
}
