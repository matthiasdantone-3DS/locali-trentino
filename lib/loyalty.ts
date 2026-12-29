import qrcode from "qrcode-generator";
import { getSetting } from "./db";
import type { D1Database, LoyaltyCard } from "./types";

export const DEFAULT_LOYALTY_PRICE = "29 €/mese";
export const DEFAULT_STAMP_GOAL = 10;
export const DEFAULT_REWARD = "Caffè gratis";
export const DEFAULT_CARD_COLOR = "#8a3b12";
export const MAX_STAMP_GOAL = 30;

export function initials(name: string): string {
  const words = name
    .split(/\s+/)
    .map((word) => word.replace(/[^\p{L}\p{N}]/gu, ""))
    .filter(Boolean);
  if (words.length === 0) return "LT";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

export function cleanColor(value: string | null | undefined, fallback = DEFAULT_CARD_COLOR): string {
  const color = String(value ?? "").trim();
  return /^#[0-9a-fA-F]{6}$/.test(color) ? color : fallback;
}

/** Monthly price shown in the demo and in the proposal email. */
export async function getLoyaltyPrice(db: D1Database): Promise<string> {
  const value = await getSetting(db, "loyalty_price");
  return value?.trim() || DEFAULT_LOYALTY_PRICE;
}

export async function getLoyaltyCard(db: D1Database, slug: string): Promise<LoyaltyCard | null> {
  return db.prepare(`SELECT * FROM loyalty_cards WHERE venue_slug = ?`).bind(slug).first<LoyaltyCard>();
}

export function qrSvg(text: string): string {
  const qr = qrcode(0, "M");
  qr.addData(text);
  qr.make();
  return qr.createSvgTag({ cellSize: 6, margin: 4, scalable: true });
}
