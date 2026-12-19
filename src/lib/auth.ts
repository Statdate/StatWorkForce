import "server-only";
import { agencyHospitalId, isOwner } from "@/lib/agency-owner";
import type { PublicPortal } from "@/lib/validation/auth";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/password";

// Brute-force lockout: N failed attempts against one badge number within a
// window locks that badge out for a cooldown period. In-memory and
// per-process — fine for this deploy (Render's free-tier web service is a
// single long-running instance), but would need a shared store (e.g. Redis)
// before scaling to multiple instances, and it resets on every deploy/restart.
const MAX_ATTEMPTS = 5;
const ATTEMPT_WINDOW_MS = 15 * 60 * 1000;
const LOCKOUT_MS = 15 * 60 * 1000;

type AttemptRecord = { count: number; windowStartedAt: number; lockedUntil: number | null };
const loginAttempts = new Map<string, AttemptRecord>();

// A fixed, valid bcrypt hash (of an arbitrary string, salt rounds matching
// src/lib/password.ts) that never matches any real password — used so a
// lookup for a non-existent badge number still pays the bcrypt cost below.
const DUMMY_HASH = "$2b$12$79i11urWWSWUuWNU7fxgZu3t5hslfqIMSJY0mZpOChPaTF461UNt2";

function attemptKey(badgeNumber: string) {
  return badgeNumber.trim().toLowerCase();
}

function secondsUntil(timestamp: number) {
  return Math.max(1, Math.ceil((timestamp - Date.now()) / 1000));
}

export type AuthResult =
  | { ok: true; user: NonNullable<Awaited<ReturnType<typeof prisma.user.findFirst>>> }
  | { ok: false; reason: "invalid" }
  | { ok: false; reason: "pending"; invited: boolean; enrollmentId:string }
  | { ok: false; reason: "locked"; retryAfterSeconds: number };

export type Portal = PublicPortal | "agency" | "mobile";

export async function authenticateUser(identifier: string, password: string, portal: Portal): Promise<AuthResult> {
  const normalizedIdentifier = identifier.trim();
  const staffEmail=portal==="staff" && normalizedIdentifier.includes("@");
  if ((portal==="hospital"&&!normalizedIdentifier.includes("@"))||(portal==="mobile"&&normalizedIdentifier.includes("@"))) return { ok: false, reason: "invalid" };
  const key = attemptKey(normalizedIdentifier);
  const existing = loginAttempts.get(key);
  if (existing?.lockedUntil && existing.lockedUntil > Date.now()) {
    return { ok: false, reason: "locked", retryAfterSeconds: secondsUntil(existing.lockedUntil) };
  }

  // Never let a public or mobile badge select the dedicated owner. Fail
  // closed if a badge is ambiguous across hospitals.
  const users = staffEmail
    ? await prisma.user.findMany({
        where: { email: key, hospitalId:"sw-agency-staff", accountType:"WORKER", isActive:true }, take:1,
      })
    : portal === "hospital"
    ? await prisma.user.findMany({
        where:hospitalLoginFilter(key),
        take:2,
      })
    : portal === "agency"
    ? await prisma.user.findMany({
        where: { email: normalizedIdentifier.toLowerCase(), hospitalId: agencyHospitalId, isActive: true },
        take: 1,
      })
    : await prisma.user.findMany({
        where: {
          isActive: true,
          hospitalId: { notIn: [agencyHospitalId,"sw-demo-staff"] },
          hospital:{NOT:{agencyClient:{is:{isDemo:true}}}},
          badgeNumber: normalizedIdentifier,
          ...(portal==="staff" ? { OR:[{email:null},{hospitalId:{not:"sw-agency-staff"}}] } : {}),
          ...(portal === "staff" ? { accountType: "WORKER" as const } : {}),
        },
        take: 2,
      });
  const user = users.length === 1 && (portal !== "agency" ||
    isOwner(users[0])) ? users[0] : null;
  // Always run the bcrypt compare, even for a badge number that doesn't
  // exist — against a fixed dummy hash so a non-existent badge takes the
  // same time as a wrong password, instead of returning near-instantly and
  // letting an attacker enumerate valid badge numbers by response time.
  const applicant=staffEmail && !user ? await prisma.staffEnrollment.findUnique({
    where:{email:key,declinedAt:null},select:{id:true,passwordHash:true,expiresAt:true}
  }) : null;
  const passwordMatches = await verifyPassword(password, user?.passwordHash ?? applicant?.passwordHash ?? DUMMY_HASH);
  if (applicant?.passwordHash && passwordMatches) {
    loginAttempts.delete(key);
    return {ok:false,reason:"pending",invited:!!applicant.expiresAt,enrollmentId:applicant.id};
  }

  if (!user || !passwordMatches) {
    const now = Date.now();
    const record =
      existing && now - existing.windowStartedAt < ATTEMPT_WINDOW_MS
        ? existing
        : { count: 0, windowStartedAt: now, lockedUntil: null };
    record.count += 1;
    if (record.count >= MAX_ATTEMPTS) record.lockedUntil = now + LOCKOUT_MS;
    loginAttempts.set(key, record);
    return { ok: false, reason: "invalid" };
  }

  loginAttempts.delete(key);
  return { ok: true, user };
}

export function clearLoginAttempts(identifier: string) {
  loginAttempts.delete(attemptKey(identifier));
}

export function dashboardPathFor(accountType: "ADMIN" | "MANAGER" | "WORKER") {
  switch (accountType) {
    case "ADMIN":
      return "/admin";
    case "MANAGER":
      return "/manager";
    case "WORKER":
      return "/worker";
  }
}

export function hospitalLoginFilter(key:string):import("@/generated/prisma/client").Prisma.UserWhereInput {
  return {email:{equals:key,mode:"insensitive"},isActive:true,hospitalId:{not:agencyHospitalId},
          accountType:{in:["ADMIN","MANAGER"]},
          hospital:{OR:[{agencyClient:null},{agencyClient:{is:{isDemo:false,archivedAt:null,status:{not:"INACTIVE"}}}}]}};
}
