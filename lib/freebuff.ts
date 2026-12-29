import { createFreebuffNext } from "@freebuff/auth/next";

const origin = process.env.APP_ORIGIN ?? "http://localhost:3000";
// At build time the real value arrives at runtime from Sites variables.
const clientId = process.env.FREEBUFF_CLIENT_ID || "00000000-0000-4000-8000-000000000000";

export const freebuff = createFreebuffNext({
  clientId,
  issuer: process.env.FREEBUFF_ISSUER ?? "https://freebuff.com/oidc",
  baseUrl: origin,
  allowInsecureLocalhost: origin.startsWith("http://localhost") || origin.startsWith("http://127.0.0.1"),
});
