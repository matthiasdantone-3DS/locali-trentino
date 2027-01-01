import type { CSSProperties } from "react";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin";
import { passConfig } from "@/lib/applePass";
import { getDb, getEnv, getVenue } from "@/lib/db";
import { cleanColor, getLoyaltyCard, initials, qrSvg } from "@/lib/loyalty";
import { venueContent } from "@/lib/venueContent";
import StampControls from "./StampControls";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Tessera fedeltà",
  robots: { index: false, follow: false },
};

type Props = { params: Promise<{ slug: string }> };

export default async function LoyaltyCardPage({ params }: Props) {
  const { slug } = await params;
  const db = await getDb();
  const venue = await getVenue(db, slug);
  if (!venue) notFound();
  const card = await getLoyaltyCard(db, slug);
  const color = cleanColor(card?.color, venueContent(venue).accent);
  const city = venue.city && venue.city !== "Comune da verificare" ? venue.city : "Trentino";
  if (!card) {
    return (
      <main className="loyalty-shell" style={{ "--card-color": color } as CSSProperties}>
        <article className="loyalty-card">
          <div className="loyalty-head">
            <div className="loyalty-logo" aria-hidden="true">
              {initials(venue.name)}
            </div>
            <div>
              <p className="loyalty-kicker">Tessera fedeltà</p>
              <h1>{venue.name}</h1>
              <p className="loyalty-city">{city}</p>
            </div>
          </div>
          <p className="loyalty-hint" style={{ marginTop: 20 }}>
            Tessera fedeltà non ancora attiva per questo locale. Il titolare può crearla dal pannello di controllo.
          </p>
        </article>
      </main>
    );
  }

  const admin = await requireAdmin();
  const isOwner = admin.ok;
  const env = await getEnv();
  const requestHeaders = await headers();
  const host = requestHeaders.get("host");
  const proto = requestHeaders.get("x-forwarded-proto") ?? "https";
  const origin = (env.APP_ORIGIN ?? "").replace(/\/$/, "") || (host ? `${proto}://${host}` : "");
  const cardUrl = `${origin}/tessera/${venue.slug}`;
  const wallet = passConfig(env);
  const full = card.stamps >= card.stamps_goal;
  const slots = Array.from({ length: card.stamps_goal }, (_, index) => index < card.stamps);

  return (
    <main className="loyalty-shell" style={{ "--card-color": color } as CSSProperties}>
      <article className="loyalty-card">
        <div className="loyalty-head">
          <div className="loyalty-logo" aria-hidden="true">
            {initials(venue.name)}
          </div>
          <div>
            <p className="loyalty-kicker">Tessera fedeltà</p>
            <h1>{venue.name}</h1>
            <p className="loyalty-city">{city}</p>
          </div>
        </div>

        <div className="loyalty-stamps" aria-label={`${card.stamps} timbri su ${card.stamps_goal}`}>
          {slots.map((filled, index) => (
            <span key={index} className={`loyalty-stamp${filled ? " filled" : ""}`}>
              {filled ? "✓" : index + 1}
            </span>
          ))}
        </div>
        <p className="loyalty-progress">
          {card.stamps} timbri su {card.stamps_goal}
        </p>
        <p className={`loyalty-reward${full ? " full" : ""}`}>
          {full ? `Premio raggiunto: ${card.reward}` : `Premio: ${card.reward}`}
        </p>

        <div className="loyalty-qr" dangerouslySetInnerHTML={{ __html: qrSvg(cardUrl) }} />
        <p className="loyalty-hint">
          Mostra questo QR al locale a ogni visita. Il titolare aggiunge un timbro dal suo accesso.
        </p>

        <div className="wallet-box">
          {wallet.ok ? (
            <>
              <a className="wallet-btn" href={`/tessera/${venue.slug}/pass`}>
                <span aria-hidden="true">&#xf8ff;</span> Aggiungi ad Apple Wallet
              </a>
              <p className="wallet-note">
                Il pass si aggiorna da solo in Wallet quando il titolare aggiunge un timbro: riapri il pass per vedere i timbri nuovi.
              </p>
            </>
          ) : (
            <>
              <button className="wallet-btn" type="button" disabled>
                <span aria-hidden="true">&#xf8ff;</span> Aggiungi ad Apple Wallet
              </button>
              <p className="wallet-note">
                Apple Wallet non è ancora attivo: il sito non ha i certificati Apple Developer. Per ora usa il QR qui sopra.
              </p>
            </>
          )}
        </div>
      </article>

      {isOwner ? (
        <section className="loyalty-owner card">
          <h2>Area del titolare</h2>
          <p className="small muted">
            Vista del titolare (stesso accesso del pannello). A ogni visita del cliente premi «Aggiungi timbro».
          </p>
          <StampControls slug={venue.slug} full={full} hasStamps={card.stamps > 0} />
          <div className="row" style={{ marginTop: 12 }}>
            <a className="btn ghost small" href={`/locali/${venue.slug}`}>
              Torna alla scheda del locale
            </a>
          </div>
          <p className="small muted" style={{ marginTop: 10, marginBottom: 0 }}>
            Quando aggiungi un timbro, il pass in Apple Wallet dei clienti si aggiorna da solo la prossima volta che lo aprono.
          </p>
        </section>
      ) : null}

      <p className="loyalty-foot">
        Tessera fedeltà digitale di {venue.name}. Link: <code>{cardUrl}</code>
      </p>
    </main>
  );
}
