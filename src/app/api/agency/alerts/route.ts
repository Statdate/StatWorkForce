import { createHash } from "node:crypto";
import { getApiUser, isAgencyAdmin } from "@/lib/dal";
import { shift } from "@/lib/agency";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const user = await getApiUser();
  if (!user || !isAgencyAdmin(user)) return new Response(null, { status: 403 });
  const now = new Date();
  const [requests, availability] = await Promise.all([
    prisma.agencyRequest.findMany({
    where: { client: { archivedAt: null }, startsAt: { gt: now }, closedAt: null },
    select: { id: true, unit: true, startsAt: true, endsAt: true, reviewedAt: true, specialty: true, nurseType: true, quantity: true,
      client: { select: { isDemo: true, facilityName: true } }, responses: { select: { workerId: true, matchedAt: true, interestedAt: true }, orderBy: { workerId: "asc" } } },
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    }),
    prisma.agencyAvailability.findMany({
      where: { endsAt: { gt: now } }, select: { id: true }, orderBy: { id: "asc" },
    }),
  ]);
  function summary(demo: boolean) {
    const unread = requests.filter(r => !r.reviewedAt && r.client.isDemo === demo);
    const item = unread[0];
    if (!item) return "";
    return (demo ? "Demo · " : "") + unread.length + " new · " + item.client.facilityName + " · " +
      item.quantity + " × " + item.specialty + " " + item.nurseType + " · " + item.unit + " · " + shift(item);
  }
  return Response.json({
    live: summary(false), demo: summary(true),
    stamp: createHash("sha256").update(JSON.stringify([requests, availability])).digest("hex"),
  }, { headers: { "Cache-Control": "private, no-store" } });
}
