"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { DEFAULT_STAMP_GOAL, DEFAULT_REWARD, MAX_STAMP_GOAL } from "@/lib/loyalty";
import type { LoyaltyCard, Venue } from "@/lib/types";

type Props = {
  venue: Venue;
  card: LoyaltyCard | null;
  cardUrl: string;
  defaultColor: string;
};

export default function LoyaltyPanel({ venue, card, cardUrl, defaultColor }: Props) {
  const router = useRouter();
  const [shownCard, setShownCard] = useState<LoyaltyCard | null>(card);
  const [goal, setGoal] = useState(String(card?.stamps_goal ?? DEFAULT_STAMP_GOAL));
  const [reward, setReward] = useState(card?.reward ?? DEFAULT_REWARD);
  const [color, setColor] = useState(card?.color || defaultColor);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  useEffect(() => {
    setShownCard(card);
    if (card) {
      setGoal(String(card.stamps_goal));
      setReward(card.reward);
      setColor(card.color || defaultColor);
    }
  }, [card, defaultColor]);

  async function save() {
    setError("");
    setInfo("");
    const stampsGoal = Number(goal);
    if (!Number.isInteger(stampsGoal) || stampsGoal < 1 || stampsGoal > MAX_STAMP_GOAL) {
      setError(`Il numero di timbri deve essere tra 1 e ${MAX_STAMP_GOAL}.`);
      return;
    }
    if (!reward.trim()) {
      setError("Scrivi il premio finale della tessera.");
      return;
    }
    setBusy(true);
    try {
      const response = await fetch(`/api/venues/${venue.slug}/loyalty`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ stampsGoal, reward: reward.trim(), color }),
      });
      const data = (await response.json().catch(() => ({}))) as { card?: LoyaltyCard; error?: string };
      if (!response.ok) {
        setError(data.error ?? "Non è stato possibile salvare la tessera.");
        return;
      }
      if (data.card) setShownCard(data.card);
      setInfo(shownCard ? "Tessera fedeltà aggiornata." : "Tessera fedeltà creata. Ecco anteprima e link da mostrare al locale.");
      router.refresh();
    } catch {
      setError("Errore di rete.");
    } finally {
      setBusy(false);
    }
  }

  async function copyLink() {
    setError("");
    try {
      await navigator.clipboard.writeText(cardUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Copia non riuscita: seleziona il link e copialo a mano.");
    }
  }

  return (
    <div className="card">
      <h2>Tessera fedeltà digitale</h2>
      <p className="small muted">
        Crea per {venue.name} una tessera fedeltà con nome del locale, iniziali, colore del locale e caselle dei
        timbri. I clienti la aprono dal telefono con il link o il QR; il titolare aggiunge un timbro a ogni visita dal
        proprio accesso. Il pass Apple Wallet nativo richiede un account Apple Developer: per ora la tessera è una
        pagina web con QR, pronta sul telefono.
      </p>
      {error ? <div className="banner err">{error}</div> : null}
      {info ? <div className="banner ok">{info}</div> : null}

      <div className="stack">
        <div className="row" style={{ alignItems: "flex-end" }}>
          <label className="field" style={{ maxWidth: 190 }}>
            Timbri per il premio
            <input
              type="number"
              min={1}
              max={MAX_STAMP_GOAL}
              value={goal}
              onChange={(event) => setGoal(event.target.value)}
            />
          </label>
          <label className="field" style={{ flex: "1 1 220px" }}>
            Premio finale
            <input
              type="text"
              maxLength={80}
              value={reward}
              onChange={(event) => setReward(event.target.value)}
              placeholder="Esempio: Caffè gratis"
            />
          </label>
          <label className="field" style={{ maxWidth: 130 }}>
            Colore del locale
            <input
              type="color"
              value={color}
              onChange={(event) => setColor(event.target.value)}
              style={{ height: 42, padding: 4 }}
            />
          </label>
        </div>
        <div className="row">
          <button className="btn" type="button" onClick={save} disabled={busy}>
            {shownCard ? "Salva modifiche tessera" : "Crea tessera fedeltà"}
          </button>
        </div>
      </div>

      {shownCard ? (
        <div style={{ marginTop: 16 }}>
          <div className="row">
            <a className="btn ghost small" href={cardUrl} target="_blank" rel="noopener">
              Apri tessera (anteprima)
            </a>
            <button className="btn ghost small" type="button" onClick={copyLink}>
              {copied ? "Link copiato" : "Copia link da mostrare al locale"}
            </button>
          </div>
          <p className="small" style={{ marginTop: 10 }}>
            Link da mostrare al locale: <code>{cardUrl}</code>
          </p>
          <p className="small muted">
            Timbri attuali: <strong>{shownCard.stamps} / {shownCard.stamps_goal}</strong>. Per aggiungere un timbro, apri
            la tessera dal tuo accesso e premi «Aggiungi timbro».
          </p>
          <iframe className="loyalty-preview" title={`Anteprima tessera di ${venue.name}`} src={cardUrl} loading="lazy" />
        </div>
      ) : null}
    </div>
  );
}
