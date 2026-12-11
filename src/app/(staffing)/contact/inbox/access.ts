import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const inboxCookie = "swf_inquiry_inbox";
const accessKeyDigest = "22268ecc41bf00006665387db87fcf38e837ca00b74f8cb221e9d3d773484e7e";

export function matchesDigest(candidate: string, expected: string) {
  return /^[a-f0-9]{64}$/.test(candidate) &&
    timingSafeEqual(Buffer.from(candidate, "hex"), Buffer.from(expected, "hex"));
}

export function checkAccessKey(key: string) {
  return key.length <= 128 && matchesDigest(createHash("sha256").update(key).digest("hex"), accessKeyDigest);
}

export function inboxProof() {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error("SESSION_SECRET is required");
  return createHmac("sha256", secret).update("staffing-inquiries:" + accessKeyDigest).digest("hex");
}

export async function hasInboxAccess() {
  const proof = (await cookies()).get(inboxCookie)?.value;
  return proof ? matchesDigest(proof, inboxProof()) : false;
}
