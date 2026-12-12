"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { agencyHospitalId, ownerBadge } from "@/lib/agency-owner";
import { clearLoginAttempts } from "@/lib/auth";
import { grantLifetimeMs } from "@/lib/owner-grant.mjs";
import { hashPassword, validateNewPassword } from "@/lib/password";
import { prisma } from "@/lib/prisma";
import { createSession } from "@/lib/session";
import { grantCookie, grantPath, ownerAccess } from "./access";

const unavailable = "This code has expired, was already used, or is invalid for this account. Request a new code.";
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
  redirect("/admin/hospitals");
}
