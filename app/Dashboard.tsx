"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { Venue } from "@/lib/types";
import { STATUS_LABELS } from "@/lib/types";
import { CATEGORY_LABELS } from "@/lib/venueContent";
import DiscoverButton from "./DiscoverButton";
import LoyaltyPriceForm from "./LoyaltyPriceForm";

type Props = { venues: Venue[]; emailReady: boolean; loyaltyPrice: string };

export default function Dashboard({ venues, emailReady, loyaltyPrice }: Props) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [city, setCity] = useState("all");

  const cities = useMemo(
    () => [...new Set(venues.map((venue) => venue.city).filter(Boolean))].sort((a, b) => a.localeCompare(b, "it")),
    [venues],
  );

  const filtered = useMemo(() => {
    const text = search.trim().toLowerCase();
    return venues.filter((venue) => {
      if (status !== "all" && venue.status !== status) return false;
      if (city !== "all" && venue.city !== city) return false;
      if (!text) return true;
      return [venue.name, venue.city, venue.street, venue.email, venue.phone]
        .join(" ")
        .toLowerCase()
        .includes(text);
    });
  }, [venues, search, status, city]);

  const count = (value: string) => venues.filter((venue) => venue.status === value).length;
  const withEmail = venues.filter((venue) => venue.status === "new" && venue.email).length;

  return (
    <div>
      {!emailReady ? (
        <div className="banner warn">
          <strong>Invio email da collegare.</strong> Manca il segreto <code>BREVO_API_KEY</code> in Sites → Secrets.
          Senza chiave le demo si vedono, ma l&apos;email non può partire. I passi sono nel README della repository.
        </div>
      ) : null}

      <div className="stats">
        <div className="stat"><b>{venues.length}</b><span>Locali</span></div>
        <div className="stat"><b>{withEmail}</b><span>Pronti con email</span></div>
        <div className="stat"><b>{count("new")}</b><span>Demo da inviare</span></div>
        <div className="stat"><b>{count("sent")}</b><span>In attesa di risposta</span></div>
        <div className="stat"><b>{count("accepted")}</b><span>Hanno detto sì</span></div>
      </div>

      <div className="card">
        <h2>Prezzo mensile tessera fedeltà</h2>
        <p className="muted small">
          Questo prezzo compare nella demo del locale e nell&apos;email di proposta. Il valore iniziale è di esempio:
          cambialo quando vuoi.
        </p>
        <LoyaltyPriceForm price={loyaltyPrice} />
      </div>

      <div className="card">
        <h2>Cerca locali in provincia di Trento</h2>
        <p className="muted small">
          Fonte pubblica e gratuita: OpenStreetMap. Vengono presi bar, ristoranti, caffè, pub, fast food, gelaterie e
          birrerie senza sito web o con un sito datato. L&apos;elenco iniziale di {venues.length} locali è già caricato.
        </p>
        <DiscoverButton />
      </div>

      <div className="filters">
        <input
          type="search"
          aria-label="Cerca locale"
          placeholder="Cerca nome, comune, email, telefono…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <select aria-label="Stato" value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="all">Tutti gli stati</option>
          <option value="new">Demo pronta</option>
          <option value="sent">Email inviata</option>
          <option value="accepted">Ha detto sì</option>
          <option value="declined">Non interessato</option>
        </select>
        <select aria-label="Comune" value={city} onChange={(event) => setCity(event.target.value)}>
          <option value="all">Tutti i comuni</option>
          {cities.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
      </div>

      <p className="small muted">
        {filtered.length} locali mostrati su {venues.length}.
      </p>

      <div className="venue-list">
        {filtered.map((venue) => {
          const address = [venue.street, venue.housenumber].filter(Boolean).join(" ");
          return (
            <article className="venue-card" key={venue.slug}>
              <div className="head">
                <h3>{venue.name}</h3>
                <span className={`badge ${venue.status}`}>{STATUS_LABELS[venue.status] ?? venue.status}</span>
              </div>
              <p className="meta">
                {CATEGORY_LABELS[venue.category] ?? "Locale"} · {venue.city}
              </p>
              {address ? <p className="addr">{address}</p> : null}
              <div className="facts">
                <span className={`chip ${venue.website_status}`}>
                  {venue.website_status === "old" ? "Sito datato" : "Senza sito"}
                </span>
                {venue.email ? <span className="chip">✉ {venue.email}</span> : <span className="chip old">Email mancante</span>}
                {venue.phone ? <span className="chip">☎ {venue.phone}</span> : null}
              </div>
              {venue.website_status === "old" && venue.website_reason ? (
                <p className="small muted" style={{ margin: 0 }}>
                  {venue.website_reason}
                </p>
              ) : null}
              <div className="actions">
                <Link className="btn small" href={`/locali/${venue.slug}`}>
                  Apri scheda
                </Link>
                <a className="btn ghost small" href={`/demo/${venue.slug}`} target="_blank" rel="noopener">
                  Vedi demo
                </a>
              </div>
            </article>
          );
        })}
        {filtered.length === 0 ? <div className="card">Nessun locale con questi filtri.</div> : null}
      </div>
    </div>
  );
}
