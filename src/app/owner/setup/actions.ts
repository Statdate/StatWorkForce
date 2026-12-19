"use server";

import { after } from "next/server";
import { sendOwnerReset } from "@/lib/staff-mail";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { agencyHospitalId, ownerBadge, ownerEmail } from "@/lib/agency-owner";
import { clearLoginAttempts } from "@/lib/auth";
import { emailGrant, grantLifetimeMs } from "@/lib/owner-grant.mjs";
import { hashPassword, validateNewPassword } from "@/lib/password";
import { prisma } from "@/lib/prisma";
import { createSession } from "@/lib/session";
import { grantCookie, grantPath, ownerAccess } from "./access";

const unavailable = "This link or code is invalid, expired or already used. Request a new reset link.";
const options = { path: grantPath, httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict" as const };

export async function verifyCode(_state: string | null, data: FormData): Promise<string | null> {
  const raw = data.get("code");
  if (typeof raw !== "string" || raw.length > 100) return unavailable;
  const code = raw.trim();
  const access = await ownerAccess(code);
  if (!access) return unavailable;
  (await cookies()).set(grantCookie, code, {
    ...options, expires: new Date(access.issuedAt.getTime() + grantLifetimeMs),
  });
  redirect(grantPath);
}

export async function finishSetup(_state: string | null, data: FormData): Promise<string | null> {
  const access = await ownerAccess();
  if (!access) return unavailable;
  const { email, current, issuedAt } = access;
  const next = validateNewPassword(data);
  if (!next.password) return next.error ?? "Check your password.";
  const passwordHash = await hashPassword(next.password);
  const passwordChangedAt = new Date();
  if (passwordChangedAt.getTime() - issuedAt.getTime() >= grantLifetimeMs) return unavailable;

  let userId: string;
  try {
    if (current) {
      const updated = await prisma.user.updateMany({
        where: {
          id: current.id, isActive: true, accountType: "ADMIN", email,
          hospitalId: agencyHospitalId, badgeNumber: ownerBadge,
          passwordChangedAt: current.passwordChangedAt,
        },
        data: { passwordHash, passwordChangedAt },
      });
      if (updated.count !== 1) return unavailable;
      userId = current.id;
    } else {
      // The unique email and organization/badge constraints serialize first use.
      const owner = await prisma.user.create({
        data: {
          hospital: { connectOrCreate: {
            where: { id: agencyHospitalId },
            create: { id: agencyHospitalId, name: "Stat Workforce Agency" },
          } },
          accountType: "ADMIN", email, badgeNumber: ownerBadge,
          firstName: "Anthony", lastName: "Brown", passwordHash, passwordChangedAt,
        },
        select: { id: true },
      });
      userId = owner.id;
    }
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "P2002") return unavailable;
    throw error;
  }
  (await cookies()).set(grantCookie, "", { ...options, maxAge: 0 });
  clearLoginAttempts(email);
  await createSession(userId, "ADMIN", passwordChangedAt);
  redirect("/admin");
}

// One owner per deployment. Reserve a slot before any async work to limit
// simultaneous submissions. Only matching requests consume the allowance.
let lastRequest = 0;
const requests: number[] = [];

export async function requestReset(_state: string, data: FormData): Promise<string> {
  const address = data.get("email");
  const email = ownerEmail();
  const now = Date.now();
  const notice = "If the email matches the agency admin account, check your inbox and spam folder for a link from support@statworkforce.com. Allow a few minutes before trying again.";
  if (!email || typeof address !== "string" || address.trim().toLowerCase() !== email) return notice;
  while (requests.length && requests[0] <= now - 3600000) requests.shift();
  if (now - lastRequest < 60000 || requests.length >= 5) return notice;
  lastRequest = now;
  requests.push(now);
  // SMTP latency and delivery failures must not disclose the owner address.
  after(async () => {
    try {
      const grant = emailGrant(email, now);
      const access = await ownerAccess(grant);
      if (!access?.current) return;
      const status = await sendOwnerReset(access.email, grant);
      if (status !== "accepted") console.error("Owner reset email failed", status);
    } catch {
      console.error("Owner reset request failed");
    }
  });
  return notice;
}
