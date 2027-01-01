import { getEnv } from "./db";
import type { AppEnv, D1Database, LoyaltyCard, Venue } from "./types";
import { cleanColor } from "./loyalty";
import { venueContent } from "./venueContent";
import { createZipBytes } from "./zip";

const encoder = new TextEncoder();

export const PASS_SECRET_KEYS = [
  "APPLE_PASS_CERT",
  "APPLE_PASS_KEY",
  "APPLE_PASS_KEY_PASSWORD",
  "APPLE_WWDR_CERT",
  "APPLE_PASS_TYPE_ID",
  "APPLE_TEAM_ID",
] as const;

/** Tells if all Apple Wallet secrets are present. Missing values are only names. */
export function passConfig(env: AppEnv): { ok: boolean; missing: string[] } {
  const missing = PASS_SECRET_KEYS.filter((key) => !String(env[key] ?? "").trim());
  return { ok: missing.length === 0, missing };
}

export async function passConfigured(): Promise<boolean> {
  return passConfig(await getEnv()).ok;
}

/** Public base URL of the site, used for links and Wallet callbacks. */
export function siteOrigin(request: Request, env: AppEnv): string {
  return (env.APP_ORIGIN ?? "").replace(/\/$/, "") || new URL(request.url).origin;
}

/** Stable random token that lets Wallet call the update service for this pass. */
export async function ensurePassAuthToken(db: D1Database, card: LoyaltyCard): Promise<string> {
  if (card.auth_token) return card.auth_token;
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const token = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  await db.prepare(`UPDATE loyalty_cards SET auth_token = ? WHERE venue_slug = ?`).bind(token, card.venue_slug).run();
  card.auth_token = token;
  return token;
}

// ---------- DER / ASN.1 helpers ----------

type Tlv = { tag: number; start: number; contentStart: number; end: number; next: number };

function concat(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let pos = 0;
  for (const part of parts) {
    out.set(part, pos);
    pos += part.length;
  }
  return out;
}

function derLength(length: number): Uint8Array {
  if (length < 0x80) return new Uint8Array([length]);
  const bytes: number[] = [];
  let value = length;
  while (value > 0) {
    bytes.unshift(value & 0xff);
    value = Math.floor(value / 256);
  }
  return new Uint8Array([0x80 | bytes.length, ...bytes]);
}

function tlv(tag: number, content: Uint8Array): Uint8Array {
  return concat([new Uint8Array([tag]), derLength(content.length), content]);
}

function seq(...items: Uint8Array[]): Uint8Array {
  return tlv(0x30, concat(items));
}

function setOf(...items: Uint8Array[]): Uint8Array {
  return tlv(0x31, concat(items));
}

function intDer(value: number): Uint8Array {
  if (value === 0) return new Uint8Array([0x02, 0x01, 0x00]);
  const bytes: number[] = [];
  let n = value;
  while (n > 0) {
    bytes.unshift(n & 0xff);
    n = Math.floor(n / 256);
  }
  if (bytes[0] & 0x80) bytes.unshift(0);
  return tlv(0x02, new Uint8Array(bytes));
}

function oidDer(dotted: string): Uint8Array {
  const parts = dotted.split(".").map(Number);
  const bytes: number[] = [parts[0] * 40 + parts[1]];
  for (const part of parts.slice(2)) {
    const chunk: number[] = [];
    let n = part;
    chunk.unshift(n & 0x7f);
    n = Math.floor(n / 128);
    while (n > 0) {
      chunk.unshift((n & 0x7f) | 0x80);
      n = Math.floor(n / 128);
    }
    bytes.push(...chunk);
  }
  return tlv(0x06, new Uint8Array(bytes));
}

function octetDer(bytes: Uint8Array): Uint8Array {
  return tlv(0x04, bytes);
}

function readTlv(bytes: Uint8Array, offset: number): Tlv {
  const tag = bytes[offset];
  let length = bytes[offset + 1];
  let position = offset + 2;
  if (length & 0x80) {
    const count = length & 0x7f;
    length = 0;
    for (let i = 0; i < count; i++) length = length * 256 + bytes[position + i];
    position += count;
  }
  return { tag, start: offset, contentStart: position, end: position + length, next: position + length };
}

/** Walks the direct children of a SEQUENCE or SET TLV. */
function children(bytes: Uint8Array, parent: Tlv): Tlv[] {
  const out: Tlv[] = [];
  let position = parent.contentStart;
  while (position < parent.end) {
    const child = readTlv(bytes, position);
    out.push(child);
    position = child.next;
  }
  return out;
}

function fromBase64(text: string): Uint8Array {
  const binary = atob(text.replace(/\s+/g, ""));
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function IntegerFromBytes(bytes: Uint8Array): number {
  let value = 0;
  for (const b of bytes) value = value * 256 + b;
  return value;
}

function pemBlocks(text: string): { label: string; der: Uint8Array }[] {
  const normalized = text.replace(/\\n/g, "\n");
  const blocks: { label: string; der: Uint8Array }[] = [];
  const pattern = /-----BEGIN ([A-Z0-9 ]+)-----([\s\S]*?)-----END \1-----/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(normalized))) {
    blocks.push({ label: match[1].trim(), der: fromBase64(match[2]) });
  }
  return blocks;
}

// ---------- Private key loading (PEM -> CryptoKey) ----------

function wrapPkcs1(pkcs1: Uint8Array): Uint8Array {
  return seq(intDer(0), seq(oidDer("1.2.840.113549.1.1.1"), new Uint8Array([0x05, 0x00])), octetDer(pkcs1));
}

async function decryptPkcs8(encrypted: Uint8Array, password: string): Promise<Uint8Array> {
  const outer = readTlv(encrypted, 0);
  const [algTlv, dataTlv] = children(encrypted, outer);
  const algChildren = children(encrypted, algTlv);
  const params = algChildren[1];
  const [kdfTlv, schemeTlv] = children(encrypted, params);
  const kdfChildren = children(encrypted, kdfTlv);
  const pbkdf2Params = kdfChildren[1];
  const kdfParams = children(encrypted, pbkdf2Params);
  const salt = encrypted.slice(kdfParams[0].contentStart, kdfParams[0].end);
  const iterations = Math.max(1, IntegerFromBytes(encrypted.slice(kdfParams[1].contentStart, kdfParams[1].end)));
  let hash = "SHA-1";
  let hashOid = "";
  for (const item of children(encrypted, pbkdf2Params).slice(2)) {
    const oidChild = children(encrypted, item)[0];
    if (oidChild) hashOid = oidFromTlv(encrypted, oidChild);
  }
  if (hashOid === "1.2.840.113549.2.9") hash = "SHA-256";
  else if (hashOid === "1.2.840.113549.2.10") hash = "SHA-384";
  else if (hashOid === "1.2.840.113549.2.11") hash = "SHA-512";

  const schemeChildren = children(encrypted, schemeTlv);
  const schemeOid = oidFromTlv(encrypted, schemeChildren[0]);
  const iv = encrypted.slice(schemeChildren[1].contentStart, schemeChildren[1].end);
  const aesBits = schemeOid === "2.16.840.1.101.3.4.1.42" ? 256 : 128;

  const baseKey = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const keyBits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: salt as unknown as BufferSource, iterations, hash },
    baseKey,
    aesBits,
  );
  const aesKey = await crypto.subtle.importKey("raw", keyBits, { name: "AES-CBC" }, false, ["decrypt"]);
  const encryptedBytes = encrypted.slice(dataTlv.contentStart, dataTlv.end);
  const decrypted = await crypto.subtle.decrypt(
    { name: "AES-CBC", iv: iv as unknown as BufferSource },
    aesKey,
    encryptedBytes as unknown as BufferSource,
  );
  const plain = new Uint8Array(decrypted);
  const inner = readTlv(plain, 0);
  return plain.slice(inner.start, inner.end);
}

function oidFromTlv(bytes: Uint8Array, tlvItem: Tlv): string {
  const content = bytes.slice(tlvItem.contentStart, tlvItem.end);
  if (content.length === 0) return "";
  const first = content[0];
  const parts = [Math.floor(first / 40), first % 40];
  let value = 0;
  for (let i = 1; i < content.length; i++) {
    value = value * 128 + (content[i] & 0x7f);
    if (!(content[i] & 0x80)) {
      parts.push(value);
      value = 0;
    }
  }
  return parts.join(".");
}

async function loadSigningKey(keyPem: string, password: string): Promise<CryptoKey> {
  const blocks = pemBlocks(keyPem);
  if (blocks.length === 0) throw new Error("APPLE_PASS_KEY non è una chiave PEM valida.");
  const block = blocks[0];
  let pkcs8: Uint8Array;
  if (block.label === "ENCRYPTED PRIVATE KEY") {
    if (!password) throw new Error("APPLE_PASS_KEY è cifrata: serve APPLE_PASS_KEY_PASSWORD.");
    pkcs8 = await decryptPkcs8(block.der, password);
  } else if (block.label === "RSA PRIVATE KEY") {
    pkcs8 = wrapPkcs1(block.der);
  } else if (block.label === "PRIVATE KEY") {
    pkcs8 = block.der;
  } else {
    throw new Error(`Chiave privata non riconosciuta (${block.label}). Usa una chiave PKCS#8 PEM.`);
  }
  return crypto.subtle.importKey(
    "pkcs8",
    pkcs8 as unknown as BufferSource,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"],
  );
}

// ---------- PKCS#7 detached signature ----------

const OID_DATA = "1.2.840.113549.1.7.1";
const OID_SIGNED_DATA = "1.2.840.113549.1.7.2";
const OID_SHA256 = "2.16.840.1.101.3.4.2.1";
const OID_RSA = "1.2.840.113549.1.1.1";
const OID_CONTENT_TYPE = "1.2.840.113549.1.9.3";
const OID_MESSAGE_DIGEST = "1.2.840.113549.1.9.4";

function algorithm(oid: string): Uint8Array {
  return seq(oidDer(oid), new Uint8Array([0x05, 0x00]));
}

function issuerAndSerial(certDer: Uint8Array): Uint8Array {
  const cert = readTlv(certDer, 0);
  const tbs = readTlv(certDer, cert.contentStart);
  let items = children(certDer, tbs);
  let index = 0;
  if (items[0].tag === 0xa0) index = 1; // optional version
  const serial = certDer.slice(items[index].start, items[index].end);
  const issuer = certDer.slice(items[index + 2].start, items[index + 2].end);
  return seq(issuer, serial);
}

async function sha256(data: Uint8Array): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", data as unknown as BufferSource));
}

async function pkcs7Sign(
  data: Uint8Array,
  signerCert: Uint8Array,
  certs: Uint8Array[],
  key: CryptoKey,
): Promise<Uint8Array> {
  const digest = await sha256(data);
  const contentTypeAttr = seq(oidDer(OID_CONTENT_TYPE), setOf(oidDer(OID_DATA)));
  const messageDigestAttr = seq(oidDer(OID_MESSAGE_DIGEST), setOf(octetDer(digest)));
  const signedAttrsContent = concat([contentTypeAttr, messageDigestAttr]);
  // Signature is computed over the DER-encoded SET OF signed attributes.
  const signatureInput = tlv(0x31, signedAttrsContent);
  const signature = new Uint8Array(
    await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, signatureInput as unknown as BufferSource),
  );
  const signerInfo = seq(
    intDer(1),
    issuerAndSerial(signerCert),
    algorithm(OID_SHA256),
    tlv(0xa0, signedAttrsContent),
    algorithm(OID_RSA),
    octetDer(signature),
  );
  const signedData = seq(
    intDer(1),
    setOf(algorithm(OID_SHA256)),
    seq(oidDer(OID_DATA)),
    tlv(0xa0, concat(certs)),
    setOf(signerInfo),
  );
  return seq(oidDer(OID_SIGNED_DATA), tlv(0xa0, signedData));
}

// ---------- Tiny PNG writer (uncompressed) ----------

function adler32(data: Uint8Array): number {
  let a = 1;
  let b = 0;
  for (let i = 0; i < data.length; i++) {
    a = (a + data[i]) % 65521;
    b = (b + a) % 65521;
  }
  return ((b << 16) | a) >>> 0;
}

function crc32Bytes(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    crc ^= data[i];
    for (let k = 0; k < 8; k++) crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length, false);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  const crcInput = out.slice(4, 8 + data.length);
  view.setUint32(8 + data.length, crc32Bytes(crcInput), false);
  return out;
}

function makeIconPng(size: number, hexColor: string): Uint8Array {
  const rgb = hexToRgb(hexColor);
  const raw = new Uint8Array((size * 4 + 1) * size);
  const radius = size * 0.34;
  const inner = size * 0.2;
  const center = (size - 1) / 2;
  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0;
    for (let x = 0; x < size; x++) {
      const distance = Math.hypot(x - center, y - center);
      const white = distance < radius && distance > inner;
      const offset = rowStart + 1 + x * 4;
      raw[offset] = white ? 255 : rgb[0];
      raw[offset + 1] = white ? 255 : rgb[1];
      raw[offset + 2] = white ? 255 : rgb[2];
      raw[offset + 3] = 255;
    }
  }
  const ihdr = new Uint8Array(13);
  const ihdrView = new DataView(ihdr.buffer);
  ihdrView.setUint32(0, size, false);
  ihdrView.setUint32(4, size, false);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const zlib: number[] = [0x78, 0x01];
  for (let start = 0; start < raw.length; start += 65535) {
    const chunk = raw.slice(start, Math.min(start + 65535, raw.length));
    const last = start + chunk.length >= raw.length ? 1 : 0;
    zlib.push(last, chunk.length & 0xff, (chunk.length >> 8) & 0xff, ~chunk.length & 0xff, (~chunk.length >> 8) & 0xff);
    zlib.push(...chunk);
  }
  const adler = adler32(raw);
  zlib.push((adler >>> 24) & 0xff, (adler >>> 16) & 0xff, (adler >>> 8) & 0xff, adler & 0xff);

  return concat([
    new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", new Uint8Array(zlib)),
    pngChunk("IEND", new Uint8Array(0)),
  ]);
}

// ---------- Pass builder ----------

function hexToRgb(hex: string): [number, number, number] {
  const clean = cleanColor(hex);
  return [Number.parseInt(clean.slice(1, 3), 16), Number.parseInt(clean.slice(3, 5), 16), Number.parseInt(clean.slice(5, 7), 16)];
}

function rgbString(hex: string): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgb(${r}, ${g}, ${b})`;
}

function stampBoxes(stamps: number, goal: number): string {
  return Array.from({ length: goal }, (_, index) => (index < stamps ? "●" : "○")).join(" ");
}

export type PassBuildInput = {
  db: D1Database;
  venue: Venue;
  card: LoyaltyCard;
  cardUrl: string;
  origin: string;
  env: AppEnv;
};

export async function buildPassPkpass({ db, venue, card, cardUrl, origin, env }: PassBuildInput): Promise<Uint8Array> {
  const config = passConfig(env);
  if (!config.ok) throw new Error(`Mancano i secret Apple: ${config.missing.join(", ")}`);
  const passTypeId = String(env.APPLE_PASS_TYPE_ID).trim();
  const teamId = String(env.APPLE_TEAM_ID).trim();
  const authToken = await ensurePassAuthToken(db, card);
  const content = venueContent(venue);
  const color = cleanColor(card.color, content.accent);
  const goal = Math.max(1, Math.min(30, card.stamps_goal));
  const stamps = Math.max(0, Math.min(goal, card.stamps));
  const full = stamps >= goal;
  const walletUrl = origin.replace(/\/$/, "");

  const passJson = {
    formatVersion: 1,
    passTypeIdentifier: passTypeId,
    teamIdentifier: teamId,
    serialNumber: venue.slug,
    organizationName: "Matthias Dantone",
    description: `Tessera fedeltà di ${venue.name}`,
    logoText: "Tessera fedeltà",
    backgroundColor: rgbString(color),
    foregroundColor: "rgb(255, 255, 255)",
    labelColor: "rgb(255, 255, 255)",
    webServiceURL: walletUrl,
    authenticationToken: authToken,
    barcodes: [
      {
        format: "PKBarcodeFormatQR",
        message: cardUrl,
        messageEncoding: "iso-8859-1",
        altText: "Tessera fedeltà",
      },
    ],
    barcode: {
      format: "PKBarcodeFormatQR",
      message: cardUrl,
      messageEncoding: "iso-8859-1",
      altText: "Tessera fedeltà",
    },
    storeCard: {
      headerFields: [{ key: "stamps", label: "Timbri", value: full ? "Premio raggiunto" : `${stamps} su ${goal}` }],
      primaryFields: [{ key: "venue", label: "Tessera fedeltà", value: venue.name }],
      secondaryFields: [
        {
          key: "boxes",
          label: "Caselle",
          value: goal <= 12 ? stampBoxes(stamps, goal) : `${stamps} timbri su ${goal}`,
        },
      ],
      auxiliaryFields: [{ key: "reward", label: "Premio", value: card.reward }],
      backFields: [
        {
          key: "how",
          label: "Come funziona",
          value:
            "Mostra questo pass al locale a ogni visita. Il titolare aggiunge un timbro dal suo accesso. Quando i timbri sono completi ricevi il premio.",
        },
        { key: "online", label: "Tessera online", value: cardUrl },
        { key: "venue", label: "Locale", value: `${venue.name}${venue.city ? ` · ${venue.city}` : ""}` },
      ],
    },
  };

  const files = new Map<string, Uint8Array>();
  files.set("pass.json", encoder.encode(JSON.stringify(passJson)));
  files.set("icon.png", makeIconPng(29, color));
  files.set("icon@2x.png", makeIconPng(58, color));
  files.set("icon@3x.png", makeIconPng(87, color));

  const manifest: Record<string, string> = {};
  for (const [name, data] of files) {
    manifest[name] = toHex(new Uint8Array(await crypto.subtle.digest("SHA-1", data as unknown as BufferSource)));
  }
  const manifestBytes = encoder.encode(JSON.stringify(manifest));

  const signerBlocks = pemBlocks(String(env.APPLE_PASS_CERT));
  const signerCert = signerBlocks[0]?.der;
  if (!signerCert) throw new Error("APPLE_PASS_CERT non è un certificato PEM valido.");
  const wwdrBlocks = pemBlocks(String(env.APPLE_WWDR_CERT));
  const certs = [signerCert, ...signerBlocks.slice(1).map((b) => b.der), ...wwdrBlocks.map((b) => b.der)];
  const key = await loadSigningKey(String(env.APPLE_PASS_KEY), String(env.APPLE_PASS_KEY_PASSWORD ?? ""));
  const signature = await pkcs7Sign(manifestBytes, signerCert, certs, key);

  const entries: { name: string; data: Uint8Array }[] = [];
  for (const [name, data] of files) entries.push({ name, data });
  entries.push({ name: "manifest.json", data: manifestBytes });
  entries.push({ name: "signature", data: signature });
  return createZipBytes(entries);
}
