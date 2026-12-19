import { createHmac, timingSafeEqual } from "node:crypto";

export const grantLifetimeMs = 30 * 60 * 1000;

// Shell grants support first setup. Email grants only reset an existing owner.
export function emailGrant(email, issuedAt) {
  return "mail." + signGrant("mail:" + email, issuedAt);
}
export function signGrant(email, issuedAt) {
  const secret = process.env.SESSION_SECRET;
  if (!secret || !email) throw new Error("Owner access is not configured.");
  const key = createHmac("sha256", secret).update("statworkforce/owner-recovery/v1").digest();
  const mac = createHmac("sha256", key).update(JSON.stringify([email, issuedAt])).digest("base64url");
  return issuedAt + "." + mac;
}

export function readGrant(code, email) {
  if (!email || typeof code !== "string" || !/^\d{13}\.[a-zA-Z0-9_-]{43}$/.test(code)) return null;
  const issuedAt = Number(code.slice(0, 13));
  const age = Date.now() - issuedAt;
  if (age < 0 || age >= grantLifetimeMs) return null;
  const expected = signGrant(email, issuedAt);
  if (!timingSafeEqual(Buffer.from(code), Buffer.from(expected))) return null;
  return new Date(issuedAt);
}
