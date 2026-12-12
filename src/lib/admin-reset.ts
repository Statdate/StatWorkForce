import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { agencyHospitalId } from "@/lib/agency-owner";
import { prisma } from "@/lib/prisma";

const grantLifetimeMs = 2 * 60 * 60 * 1000;

export function readAdminResetGrant(now = Date.now()) {
  const [badgeNumber, issued, digest, extra] = (process.env.ADMIN_RESET_GRANT ?? "").split(":");
  const issuedAtMs = Number(issued);
  if (
    !badgeNumber || extra !== undefined || !/^[a-f0-9]{64}$/.test(digest ?? "") ||
    !Number.isSafeInteger(issuedAtMs) || issuedAtMs > now || now - issuedAtMs >= grantLifetimeMs
  ) return null;

  return { badgeNumber, issuedAt: new Date(issuedAtMs), digest };
}

export function matchesAdminResetCode(code: FormDataEntryValue | null, digest: string) {
  if (typeof code !== "string" || !/^[a-f0-9]{64}$/.test(code)) return false;
  return timingSafeEqual(createHash("sha256").update(code).digest(), Buffer.from(digest, "hex"));
}


export async function findEligibleAdmin(grant: NonNullable<ReturnType<typeof readAdminResetGrant>>) {
  const users = await prisma.user.findMany({
    where: { badgeNumber: grant.badgeNumber, isActive: true, hospitalId: { not: agencyHospitalId } },
    take: 2,
    select: { id: true, accountType: true, passwordChangedAt: true },
  });
  const [admin] = users;
  if (users.length !== 1 || admin.accountType !== "ADMIN" ||
    (admin.passwordChangedAt && admin.passwordChangedAt >= grant.issuedAt)) return null;

  return admin;
}
