"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Props = { slug: string; full: boolean; hasStamps: boolean };

export default function StampControls({ slug, full, hasStamps }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function send(action: "add" | "reset") {
    setError("");
    setBusy(true);
    try {
      const response = await fetch(`/api/venues/${slug}/loyalty/stamp`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Non è stato possibile aggiornare i timbri.");
        return;
      }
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
      <div className="row">
        <button className="btn" type="button" onClick={() => send("add")} disabled={busy || full}>
          {full ? "Premio raggiunto" : "Aggiungi timbro"}
        </button>
        {hasStamps ? (
          <button className="btn ghost" type="button" onClick={() => send("reset")} disabled={busy}>
            {full ? "Riscuoti premio e ricomincia" : "Azzera timbri"}
          </button>
        ) : null}
      </div>
    </div>
  );
}
