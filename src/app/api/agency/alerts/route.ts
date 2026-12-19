import { createHash } from "node:crypto";
import { getApiUser, isAgencyAdmin } from "@/lib/dal";
import { shift, staffId } from "@/lib/agency";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const user = await getApiUser();
  if (!user || !isAgencyAdmin(user)) return new Response(null, { status: 403 });
  const hospitalId=staffId;
  const now = new Date();
  const [requests, availability, documents, staff] = await Promise.all([
    prisma.agencyRequest.findMany({
    where: { client: { archivedAt: null, isDemo:false, status:{ not:"INACTIVE" } }, startsAt: { gt: now }, closedAt: null },
    select: { id: true, unit: true, startsAt: true, endsAt: true, reviewedAt: true, notes:true,weeks:true,weeklyHours:true,specialty: true, nurseType: true, quantity: true,
      client: { select: { isDemo: true, facilityName: true } }, responses: { select: { workerId: true, matchedAt: true, acceptedAt:true, declinedAt:true, notices:{select:{sentAt:true,nextAttemptAt:true}}, interestedAt: true }, orderBy: { workerId: "asc" } } },
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    }),
    prisma.agencyAvailability.findMany({
      where: { endsAt: { gt: now }, worker:{hospitalId} }, select: { id: true, startsAt: true, endsAt: true }, orderBy: { id: "asc" },
    }),
    prisma.user.findMany({where:{hospitalId,accountType:"WORKER"},select:{id:true,firstName:true,lastName:true,phone:true,isActive:true,specialties:true,nurseType:true},orderBy:{id:"asc"}}),
    prisma.credential.aggregate({ where: { user: { hospitalId } }, _max: { updatedAt: true }, _count: true }),
  ]);
  function summary() {
    const unread = requests.filter(r => !r.reviewedAt);
    const item = unread[0];
    if (!item) return "";
    return unread.length + " new · " + item.client.facilityName + " · " +
      item.quantity + " × " + item.specialty + " " + item.nurseType + " · " + item.unit + " · " + shift(item);
  }
  return Response.json({
    live: summary(),
    stamp: createHash("sha256").update(JSON.stringify([requests, availability, documents, staff])).digest("hex"),
  }, { headers: { "Cache-Control": "private, no-store" } });
}
