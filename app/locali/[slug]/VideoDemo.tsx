"use client";

import { useRef, useState } from "react";

type VideoData = {
  slug: string;
  name: string;
  categoryLabel: string;
  emoji: string;
  accent: string;
  soft: string;
  city: string;
  address: string;
  phone: string;
  email: string;
  about: string;
  listTitle: string;
  listNote: string;
  items: { name: string; desc: string }[];
  hoursTitle: string;
  hours: string[];
  websiteStatus: string;
};

type Line = { text: string; size: number; weight: number; color: "ink" | "muted" | "note" | "accent" };

type Block =
  | { kind: "hero"; height: number; nameLines: string[]; badge: string }
  | { kind: "section"; height: number; titleLines: string[]; lines: Line[] }
  | { kind: "footer"; height: number; lines: string[] };

const W = 720;
const H = 1280;
const MARGIN = 36;
const CARD_W = W - MARGIN * 2;
const CARD_PAD = 32;
const INNER = CARD_W - CARD_PAD * 2;
const FONT_FAMILY = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif';

function setFont(ctx: CanvasRenderingContext2D, weight: number, size: number) {
  ctx.font = `${weight} ${size}px ${FONT_FAMILY}`;
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.replace(/\s+/g, " ").trim().split(" ");
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.length ? lines : [""];
}

type Entry = { text: string; size: number; weight: number; color: Line["color"]; gap?: number };

function buildLayout(ctx: CanvasRenderingContext2D, data: VideoData): Block[] {
  const blocks: Block[] = [];

  setFont(ctx, 700, 52);
  const nameLines = wrap(ctx, data.name, INNER - 8);
  const heroHeight = CARD_PAD + 78 + 14 + 26 + 14 + nameLines.length * 60 + 8 + 32 + 18 + 42 + CARD_PAD;
  blocks.push({
    kind: "hero",
    height: heroHeight,
    nameLines,
    badge: `${data.categoryLabel} · ${data.city}`,
  });

  function addSection(title: string, entries: Entry[], note?: string) {
    setFont(ctx, 700, 32);
    const titleLines = wrap(ctx, title, INNER);
    let height = CARD_PAD + titleLines.length * 42 + 6;
    const lines: Line[] = [];

    if (note) {
      setFont(ctx, 500, 21);
      const noteLines = wrap(ctx, note, INNER);
      for (const line of noteLines) lines.push({ text: line, size: 21, weight: 500, color: "note" });
      height += noteLines.length * 29 + 10;
    }
    for (const entry of entries) {
      if (entry.gap) height += entry.gap;
      setFont(ctx, entry.weight, entry.size);
      const wrapped = wrap(ctx, entry.text, INNER);
      const lineHeight = Math.round(entry.size * 1.35);
      for (const line of wrapped) lines.push({ text: line, size: entry.size, weight: entry.weight, color: entry.color });
      height += wrapped.length * lineHeight;
    }
    height += CARD_PAD;
    blocks.push({ kind: "section", height, titleLines, lines });
  }

  addSection("Chi siamo", [{ text: data.about, size: 25, weight: 400, color: "ink" }], "Testo di esempio");

  const menuEntries: Entry[] = [];
  data.items.forEach((item, index) => {
    menuEntries.push({ text: item.name, size: 27, weight: 700, color: "accent", gap: index === 0 ? 4 : 14 });
    menuEntries.push({ text: item.desc, size: 23, weight: 400, color: "muted" });
  });
  addSection(data.listTitle, menuEntries, data.listNote);

  addSection(
    data.hoursTitle,
    data.hours.map((line) => ({ text: line, size: 25, weight: 500, color: "ink" as const })),
  );

  const contactEntries: Entry[] = [{ text: data.address, size: 25, weight: 500, color: "ink" }];
  if (data.phone) contactEntries.push({ text: `Telefono: ${data.phone}`, size: 24, weight: 400, color: "ink", gap: 8 });
  if (data.email) contactEntries.push({ text: `Email: ${data.email}`, size: 24, weight: 400, color: "ink" });
  contactEntries.push({ text: `Sito attuale: ${data.websiteStatus}`, size: 22, weight: 400, color: "muted", gap: 8 });
  addSection("Dove siamo e contatti", contactEntries);

  blocks.push({
    kind: "footer",
    height: 150,
    lines: ["Demo gratuita di Matthias Dantone", "Contenuti di esempio da confermare con il locale"],
  });
  return blocks;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawFrame(
  ctx: CanvasRenderingContext2D,
  blocks: Block[],
  data: VideoData,
  scroll: number,
  totalHeight: number,
) {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = data.soft;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.beginPath();
  ctx.arc(W - 40, 90, 150, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(40, H - 160, 190, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(0, -scroll);
  let y = 0;

  for (const block of blocks) {
    if (block.kind === "hero") {
      ctx.save();
      roundRect(ctx, MARGIN, y, CARD_W, block.height, 34);
      ctx.clip();
      ctx.fillStyle = data.accent;
      ctx.fillRect(MARGIN, y, CARD_W, block.height);
      const gradient = ctx.createLinearGradient(MARGIN, y, MARGIN + CARD_W, y + block.height);
      gradient.addColorStop(0, "rgba(255,255,255,0.12)");
      gradient.addColorStop(1, "rgba(0,0,0,0.22)");
      ctx.fillStyle = gradient;
      ctx.fillRect(MARGIN, y, CARD_W, block.height);

      let cursor = y + CARD_PAD;
      ctx.textBaseline = "top";
      ctx.font = `64px "Apple Color Emoji", "Segoe UI Emoji", ${FONT_FAMILY}`;
      ctx.fillStyle = "#fff";
      ctx.fillText(data.emoji, MARGIN + CARD_PAD, cursor);
      cursor += 78 + 14;

      setFont(ctx, 600, 26);
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      ctx.fillText(block.badge, MARGIN + CARD_PAD, cursor);
      cursor += 26 + 14;

      setFont(ctx, 800, 52);
      ctx.fillStyle = "#fff";
      for (const line of block.nameLines) {
        ctx.fillText(line, MARGIN + CARD_PAD, cursor);
        cursor += 60;
      }
      cursor += 8;

      setFont(ctx, 500, 24);
      ctx.fillStyle = "rgba(255,255,255,0.88)";
      ctx.fillText("Demo del nuovo sito", MARGIN + CARD_PAD, cursor);
      ctx.restore();
    } else if (block.kind === "section") {
      ctx.save();
      ctx.shadowColor = "rgba(36,28,22,0.08)";
      ctx.shadowBlur = 20;
      ctx.shadowOffsetY = 8;
      roundRect(ctx, MARGIN, y, CARD_W, block.height, 28);
      ctx.fillStyle = "#fffdfb";
      ctx.fill();
      ctx.restore();

      let cursor = y + CARD_PAD;
      ctx.textBaseline = "top";
      setFont(ctx, 800, 32);
      ctx.fillStyle = data.accent;
      for (const line of block.titleLines) {
        ctx.fillText(line, MARGIN + CARD_PAD, cursor);
        cursor += 42;
      }
      cursor += 8;

      for (const line of block.lines) {
        const lineHeight = Math.round(line.size * 1.35);
        setFont(ctx, line.weight, line.size);
        if (line.color === "accent") ctx.fillStyle = data.accent;
        else if (line.color === "muted") ctx.fillStyle = "#6f655c";
        else if (line.color === "note") ctx.fillStyle = "#8a5a00";
        else ctx.fillStyle = "#2b211a";
        ctx.fillText(line.text, MARGIN + CARD_PAD, cursor);
        cursor += lineHeight;
      }
    } else {
      ctx.save();
      roundRect(ctx, MARGIN, y, CARD_W, block.height, 28);
      ctx.fillStyle = "#241c16";
      ctx.fill();
      ctx.restore();
      let cursor = y + CARD_PAD;
      ctx.textBaseline = "top";
      setFont(ctx, 700, 25);
      ctx.fillStyle = "#fff";
      ctx.fillText(block.lines[0], MARGIN + CARD_PAD, cursor);
      cursor += 36;
      setFont(ctx, 400, 22);
      ctx.fillStyle = "rgba(255,255,255,0.75)";
      ctx.fillText(block.lines[1], MARGIN + CARD_PAD, cursor);
    }
    y += block.height + 24;
  }
  ctx.restore();

  const progress = Math.max(0, Math.min(1, scroll / Math.max(1, totalHeight - H)));
  ctx.fillStyle = "rgba(36,28,22,0.12)";
  roundRect(ctx, MARGIN, H - 30, CARD_W, 8, 4);
  ctx.fill();
  ctx.fillStyle = data.accent;
  roundRect(ctx, MARGIN, H - 30, Math.max(16, CARD_W * progress), 8, 4);
  ctx.fill();
}

function pickMimeType(): string {
  const options = ["video/mp4;codecs=avc1.42E01E", "video/mp4", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
  for (const option of options) {
    if (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(option)) return option;
  }
  return "";
}

export default function VideoDemo({ slug, name }: { slug: string; name: string }) {
  const holderRef = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"idle" | "recording" | "ready" | "error">("idle");
  const [videoUrl, setVideoUrl] = useState("");
  const [videoType, setVideoType] = useState("mp4");
  const [error, setError] = useState("");

  async function generate() {
    setError("");
    setVideoUrl("");
    setState("recording");
    try {
      if (typeof MediaRecorder === "undefined" || !HTMLCanvasElement.prototype.captureStream) {
        throw new Error("Questo browser non supporta la registrazione video. Prova con Chrome o Safari aggiornato.");
      }
      const response = await fetch(`/api/venues/${slug}/video-data`);
      const data = (await response.json().catch(() => ({}))) as VideoData & { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Dati del sito non disponibili.");

      const canvas = document.createElement("canvas");
      canvas.width = W;
      canvas.height = H;
      canvas.style.width = "180px";
      canvas.style.height = "320px";
      holderRef.current?.appendChild(canvas);
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas non disponibile.");

      ctx.textBaseline = "top";
      const blocks = buildLayout(ctx, data);
      const totalHeight = blocks.reduce((sum, block) => sum + block.height + 24, 40);
      const scrollMax = Math.max(0, totalHeight - H);
      drawFrame(ctx, blocks, data, 0, totalHeight);

      const mimeType = pickMimeType();
      const stream = canvas.captureStream(30);
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType, videoBitsPerSecond: 2_800_000 } : undefined);
      const chunks: Blob[] = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data);
      };
      const stopped = new Promise<Blob>((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType || "video/webm" }));
      });

      recorder.start(250);
      const duration = 14000;
      const startedAt = performance.now();
      await new Promise<void>((resolve) => {
        const frame = () => {
          const t = Math.min(1, (performance.now() - startedAt) / duration);
          let eased = 0;
          if (t > 0.08) eased = t >= 0.92 ? 1 : (t - 0.08) / 0.84;
          eased = eased * eased * (3 - 2 * eased);
          drawFrame(ctx, blocks, data, scrollMax * eased, totalHeight);
          if (t < 1) requestAnimationFrame(frame);
          else resolve();
        };
        requestAnimationFrame(frame);
      });
      recorder.stop();
      const blob = await stopped;
      stream.getTracks().forEach((track) => track.stop());
      canvas.remove();

      const type = blob.type.includes("mp4") ? "mp4" : "webm";
      setVideoType(type);
      setVideoUrl(URL.createObjectURL(blob));
      setState("ready");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Generazione video non riuscita.");
      setState("error");
    }
  }

  return (
    <div className="stack">
      <div className="row">
        <button className="btn" type="button" onClick={generate} disabled={state === "recording"}>
          {state === "recording" ? "Registrazione in corso… (~15 s)" : videoUrl ? "Rigenera video demo" : "Genera video demo"}
        </button>
        {state === "recording" ? <span className="small muted">Non chiudere questa pagina.</span> : null}
      </div>
      {error ? <div className="banner err">{error}</div> : null}
      {videoUrl ? (
        <div className="stack">
          <video className="video-preview" src={videoUrl} controls playsInline muted loop />
          <div className="row">
            <a className="btn ghost small" href={videoUrl} download={`video-demo-${slug}.${videoType}`}>
              Scarica video demo (.{videoType})
            </a>
            <span className="small muted">Su iPhone puoi anche tenere premuto sul video e scegliere «Salva video».</span>
          </div>
          <p className="small muted">Video di {name} pronto da mandare al locale.</p>
        </div>
      ) : null}
      <div ref={holderRef} style={{ position: "fixed", left: -10000, top: 0, overflow: "hidden" }} aria-hidden="true" />
    </div>
  );
}
