"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Venue } from "@/lib/types";
import VideoDemo from "./VideoDemo";

type Props = {
  venue: Venue;
  suggested: { subject: string; body: string };
  emailReady: boolean;
  demoUrl: string;
  finalUrl: string;
  explanation: string;
};

export default function ApprovalPanel({ venue, suggested, emailReady, demoUrl, finalUrl, explanation }: Props) {
  const router = useRouter();
  const [to, setTo] = useState(venue.email_to || venue.email || "");
  const [subject, setSubject] = useState(venue.email_subject || suggested.subject);
  const [text, setText] = useState(venue.email_body || suggested.body);
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [replyBusy, setReplyBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  const canSend = venue.status === "new" || venue.status === "declined";
  const isAccepted = venue.status === "accepted";

  async function approveAndSend() {
    setError("");
    setInfo("");
    if (!checked) {
      setError("Prima controlla la demo e il testo, poi spunta la casella di approvazione.");
      return;
    }
    setBusy(true);
    try {
      const response = await fetch(`/api/venues/${venue.slug}/approve`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ to, subject, text }),
      });
      const data = (await response.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!response.ok) {
        setError(data.error ?? "Invio non riuscito.");
        return;
      }
      setInfo(`Email inviata a ${to}.`);
      router.refresh();
    } catch {
      setError("Errore di rete durante l'invio.");
    } finally {
      setBusy(false);
    }
  }

  async function markReply(reply: "yes" | "no") {
    setError("");
    setReplyBusy(true);
    try {
      const response = await fetch(`/api/venues/${venue.slug}/reply`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ reply }),
      });
      const data = (await response.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!response.ok) {
        setError(data.error ?? "Non è stato possibile salvare la risposta.");
        return;
      }
      router.refresh();
    } catch {
      setError("Errore di rete.");
    } finally {
      setReplyBusy(false);
    }
  }

  return (
    <div>
      {error ? <div className="banner err">{error}</div> : null}
      {info ? <div className="banner ok">{info}</div> : null}

      {canSend ? (
        <div className="card">
          <h2>Approvazione e invio email</h2>
          <p className="small muted">
            Mittente: <strong>Matthias Dantone &lt;dantonematthias@icloud.com&gt;</strong>. L&apos;email parte solo
            dopo il tuo clic. La demo nel messaggio: <code>{demoUrl}</code>
          </p>
          {!emailReady ? (
            <div className="banner warn">
              Invio non collegato: manca il segreto <code>BREVO_API_KEY</code> in Sites → Secrets. Puoi comunque
              preparare e controllare il testo; l&apos;invio darà errore finché la chiave non è salvata.
            </div>
          ) : null}
          <div className="stack">
            <label className="field">
              Email del locale
              <input
                type="email"
                inputMode="email"
                value={to}
                onChange={(event) => setTo(event.target.value)}
                placeholder="nome@esempio.it"
                required
              />
            </label>
            <label className="field">
              Oggetto
              <input type="text" value={subject} onChange={(event) => setSubject(event.target.value)} maxLength={200} />
            </label>
            <label className="field">
              Testo dell&apos;email
              <textarea value={text} onChange={(event) => setText(event.target.value)} maxLength={5000} />
            </label>
            <label className="check">
              <input type="checkbox" checked={checked} onChange={(event) => setChecked(event.target.checked)} />
              <span>Ho visto la demo e il testo. Approvo l&apos;invio di questa email a nome di Matthias Dantone.</span>
            </label>
            <div className="row">
              <button className="btn" type="button" onClick={approveAndSend} disabled={busy || !checked}>
                {busy ? "Invio in corso…" : "Approva e invia email"}
              </button>
              <a className="btn ghost" href={demoUrl} target="_blank" rel="noopener">
                Controlla la demo
              </a>
            </div>
          </div>
        </div>
      ) : (
        <div className="card">
          <h2>Email inviata</h2>
          {venue.email_to ? (
            <p className="small">
              A <strong>{venue.email_to}</strong>
              {venue.sent_at ? ` · ${new Date(venue.sent_at).toLocaleString("it-IT")}` : ""}
            </p>
          ) : null}
          {venue.email_subject ? (
            <dl className="kv" style={{ marginBottom: 10 }}>
              <dt>Oggetto</dt>
              <dd>{venue.email_subject}</dd>
              <dt>Testo</dt>
              <dd style={{ whiteSpace: "pre-wrap" }}>{venue.email_body}</dd>
            </dl>
          ) : null}
          <p className="small muted">
            Se l&apos;invio non è andato a buon fine, il messaggio d&apos;errore è salvato. Quando il locale risponde
            alla tua email iCloud, segna qui la risposta.
          </p>
        </div>
      )}

      {venue.status !== "new" && venue.status !== "sending" ? (
        <div className="card">
          <h2>Risposta del locale</h2>
          <p className="small muted">
            La risposta arriva nella tua casella iCloud. Se dice sì, il sistema prepara sito definitivo, file,
            spiegazione e video demo.
          </p>
          <div className="row">
            <button
              className={`btn small ${isAccepted ? "yes" : "ghost"}`}
              type="button"
              onClick={() => markReply("yes")}
              disabled={replyBusy || isAccepted}
            >
              {isAccepted ? "✓ Ha detto sì" : "Ha detto sì → crea il sito definitivo"}
            </button>
            <button
              className={`btn small ${venue.status === "declined" ? "" : "ghost"}`}
              type="button"
              onClick={() => markReply("no")}
              disabled={replyBusy || venue.status === "declined"}
            >
              Non interessato
            </button>
          </div>
        </div>
      ) : null}

      {isAccepted ? (
        <div className="card">
          <h2>Consegna: sito definitivo, file, spiegazione, video</h2>
          <p className="small muted">
            Il locale ha detto sì. Qui trovi tutto quello che serve per consegnargli il sito.
          </p>
          <div className="row" style={{ marginBottom: 14 }}>
            <a className="btn" href={finalUrl} target="_blank" rel="noopener">
              Apri sito definitivo
            </a>
            <a className="btn ghost" href={`/api/venues/${venue.slug}/download`}>
              Scarica file (ZIP)
            </a>
          </div>
          <h3>Spiegazione semplice del sito</h3>
          <pre className="explain">{explanation}</pre>
          <h3 style={{ marginTop: 18 }}>Video demo</h3>
          <p className="small muted">
            Registrazione animata del sito che scorre. La generazione avviene nel browser e dura circa 15 secondi.
          </p>
          <VideoDemo slug={venue.slug} name={venue.name} />
        </div>
      ) : null}
    </div>
  );
}
