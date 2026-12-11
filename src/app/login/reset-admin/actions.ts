"use server";

import { redirect } from "next/navigation";
import { findEligibleAdmin, matchesAdminResetCode, readAdminResetGrant } from "@/lib/admin-reset";
import { clearLoginAttempts } from "@/lib/auth";
import { hashPassword } from "@/lib/password";
import { prisma } from "@/lib/prisma";
import { createSession } from "@/lib/session";

const unavailable = "This recovery code is invalid, has expired, or has already been used.";

export async function resetAdminPassword(_state: string | null, form: FormData): Promise<string | null> {
  const grant = readAdminResetGrant();
  if (!grant || !matchesAdminResetCode(form.get("code"), grant.digest)) return unavailable;

  const password = form.get("password");
  if (typeof password !== "string" || password.trim().length < 10 || Buffer.byteLength(password, "utf8") > 72) {
    return "Use at least 10 characters and at most 72 bytes. A mix of unrelated words works well.";
  }
  if (password !== form.get("confirmation")) return "The new passwords don’t match.";

  const admin = await findEligibleAdmin(grant);
  if (!admin) return unavailable;

  const passwordHash = await hashPassword(password);
  if (!readAdminResetGrant()) return unavailable;

  // Compare and set so two submissions using the same grant cannot both succeed.
  const passwordChangedAt = new Date();
  const result = await prisma.user.updateMany({
    where: {
      id: admin.id,
      badgeNumber: grant.badgeNumber,
      accountType: "ADMIN",
      isActive: true,
      passwordChangedAt: admin.passwordChangedAt,
    },
    data: { passwordHash, passwordChangedAt },
  });
  if (result.count !== 1) return unavailable;

  clearLoginAttempts(grant.badgeNumber);
  await createSession(admin.id, "ADMIN", passwordChangedAt);
  redirect("/admin");
}
