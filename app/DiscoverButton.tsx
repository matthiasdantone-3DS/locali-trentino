"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function DiscoverButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  async function discover() {
    setBusy(true);
    setMessage("");
    setIsError(false);
    try {
      const response = await fetch("/api/discover", { method: "POST" });
      const data = (await response.json().catch(() => ({}))) as { message?: string; error?: string };
      if (!response.ok) {
        setIsError(true);
        setMessage(data.error ?? "Ricerca non riuscita.");
      } else {
        setMessage(`${data.message ?? "Ricerca completata."} Ricarico l'elenco…`);
        router.refresh();
      }
    } catch {
      setIsError(true);
      setMessage("Errore di rete durante la ricerca.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack">
      <div className="row">
        <button className="btn" onClick={discover} disabled={busy} type="button">
          {busy ? "Cerco su OpenStreetMap…" : "Cerca nuovi locali"}
        </button>
        <span className="small muted">Provincia di Trento · può richiedere 20–40 secondi</span>
      </div>
      {message ? <div className={`banner ${isError ? "err" : "ok"}`}>{message}</div> : null}
    </div>
  );
}
