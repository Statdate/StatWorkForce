import "server-only";
import { cookies } from "next/headers";
import { agencyHospitalId, isOwner, ownerBadge, ownerEmail } from "@/lib/agency-owner";
import { readGrant } from "@/lib/owner-grant.mjs";
import { prisma } from "@/lib/prisma";

export const grantCookie = "swf_owner_recovery";
export const grantPath = "/owner/setup";

export async function ownerAccess(code?: string) {
  const email = ownerEmail();
  const token = code ?? (await cookies()).get(grantCookie)?.value;
  const mailed = token?.startsWith("mail.");
  const issuedAt = mailed ? readGrant(token?.slice(5), "mail:" + email) : readGrant(token, email);
  if (!email || !issuedAt) return null;

  // Never promote an unrelated account or re-enable a disabled owner.
  const matches = await prisma.user.findMany({
    where: { OR: [{ email }, { hospitalId: agencyHospitalId, badgeNumber: ownerBadge }] },
    select: {
      id: true, email: true, accountType: true, hospitalId: true,
      badgeNumber: true, isActive: true, passwordChangedAt: true, createdAt: true,
    },
    take: 2,
  });
  const current = matches[0] ?? null;
  if ((mailed && !current) || matches.length > 1 || (current && (!isOwner(current) ||
      current.createdAt >= issuedAt || (current.passwordChangedAt && current.passwordChangedAt >= issuedAt)))) {
    return null;
  }
  return { email, issuedAt, current };
}
