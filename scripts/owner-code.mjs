import { signGrant } from "../src/lib/owner-grant.mjs";

if (!process.stdout.isTTY) throw new Error("Run this command in an interactive terminal.");
const email = process.env.AGENCY_ADMIN_EMAIL?.trim().toLowerCase();
if (!email || !process.env.SESSION_SECRET) throw new Error("Owner access is not configured.");
console.log("Stat Workforce | One-time owner code for " + email);
console.log("Use within 30 minutes at /owner/setup. Keep this code private.");
console.log(signGrant(email, Date.now()));
