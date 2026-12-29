"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function LoyaltyPriceForm({ price }: { price: string }) {
  const router = useRouter();
  const [value, setValue] = useState(price);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  async function save() {
    setError("");
    setInfo("");
    if (!value.trim()) {
      setError("Scrivi il prezzo mensile della tessera fedeltà.");
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/settings/loyalty", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ price: value.trim() }),
      });
      const data = (await response.json().catch(() => ({}))) as { price?: string; error?: string };
      if (!response.ok) {
        setError(data.error ?? "Non è stato possibile salvare il prezzo.");
        return;
      }
      if (data.price) setValue(data.price);
      setInfo("Prezzo salvato: va nella demo e nell'email di proposta.");
      router.refresh();
    } catch {
      setError("Errore di rete.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      {error ? <div className="banner err">{error}</div> : null}
      {info ? <div className="banner ok">{info}</div> : null}
      <div className="row" style={{ alignItems: "flex-end" }}>
        <label className="field" style={{ flex: "1 1 220px", maxWidth: 320 }}>
          Prezzo mensile della tessera (valore di esempio)
          <input
            type="text"
            maxLength={40}
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder="Esempio: 29 €/mese"
          />
        </label>
        <button className="btn small" type="button" onClick={save} disabled={busy}>
          {busy ? "Salvataggio…" : "Salva prezzo"}
        </button>
      </div>
    </div>
  );
}
