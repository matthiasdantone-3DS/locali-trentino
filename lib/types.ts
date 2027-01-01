export type VenueStatus = "new" | "sending" | "sent" | "accepted" | "declined";

export type Venue = {
  osm_key: string;
  name: string;
  category: string;
  street: string;
  housenumber: string;
  postcode: string;
  city: string;
  phone: string;
  email: string;
  website: string;
  opening_hours: string;
  lat: number | null;
  lon: number | null;
  slug: string;
  website_status: "none" | "old";
  website_reason: string;
  status: VenueStatus;
  email_subject: string | null;
  email_body: string | null;
  email_to: string | null;
  sent_at: string | null;
  replied_at: string | null;
  last_error: string | null;
  source: string;
};

export type LoyaltyCard = {
  venue_slug: string;
  stamps_goal: number;
  stamps: number;
  reward: string;
  color: string;
  auth_token: string | null;
  created_at: string;
  updated_at: string;
};

export type SeedVenue = Pick<
  Venue,
  | "osm_key"
  | "name"
  | "category"
  | "street"
  | "housenumber"
  | "postcode"
  | "city"
  | "phone"
  | "email"
  | "website"
  | "opening_hours"
  | "lat"
  | "lon"
  | "slug"
  | "website_status"
  | "website_reason"
>;

export type D1Statement = {
  bind(...values: unknown[]): D1Statement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  run(): Promise<{ success: boolean; meta?: { changes?: number } }>;
};

export type D1Database = {
  prepare(sql: string): D1Statement;
  batch(statements: D1Statement[]): Promise<unknown[]>;
};

export type AppEnv = {
  DB: D1Database;
  APP_ORIGIN?: string;
  FREEBUFF_CLIENT_ID?: string;
  FREEBUFF_ISSUER?: string;
  BREVO_API_KEY?: string;
  MAIL_FROM?: string;
  ALLOW_LOCAL_ADMIN?: string;
  APPLE_PASS_CERT?: string;
  APPLE_PASS_KEY?: string;
  APPLE_PASS_KEY_PASSWORD?: string;
  APPLE_WWDR_CERT?: string;
  APPLE_PASS_TYPE_ID?: string;
  APPLE_TEAM_ID?: string;
};

export const STATUS_LABELS: Record<string, string> = {
  new: "Demo pronta",
  sending: "Invio in corso",
  sent: "Email inviata",
  accepted: "Ha detto sì",
  declined: "Non interessato",
};
