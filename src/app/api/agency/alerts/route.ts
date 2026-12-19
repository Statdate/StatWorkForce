import { createHash } from "node:crypto";
import { getApiUser, isAgencyAdmin } from "@/lib/dal";
import { shift, staffId, demoId } from "@/lib/agency";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const user = await getApiUser();
  if (!user || !isAgencyAdmin(user)) return new Response(null, { status: 403 });
  const demo=new URL(request.url).searchParams.get("mode")==="demo";
  const hospitalId=demo?demoId:staffId;
  const now = new Date();
  const [requests, availability, documents] = await Promise.all([
    prisma.agencyRequest.findMany({
    where: { client: { archivedAt: null, isDemo:demo, status:{ not:"INACTIVE" } }, startsAt: { gt: now }, closedAt: null },
    select: { id: true, unit: true, startsAt: true, endsAt: true, reviewedAt: true, specialty: true, nurseType: true, quantity: true,
      client: { select: { isDemo: true, facilityName: true } }, responses: { select: { workerId: true, matchedAt: true, acceptedAt:true, declinedAt:true, notices:{select:{sentAt:true,nextAttemptAt:true}}, interestedAt: true }, orderBy: { workerId: "asc" } } },
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    }),
    prisma.agencyAvailability.findMany({
      where: { endsAt: { gt: now }, worker:{hospitalId} }, select: { id: true, startsAt: true, endsAt: true }, orderBy: { id: "asc" },
    }),
    prisma.credential.aggregate({ where: { user: { hospitalId } }, _max: { updatedAt: true }, _count: true }),
  ]);
  function summary(demo: boolean) {
    const unread = requests.filter(r => !r.reviewedAt && r.client.isDemo === demo);
    const item = unread[0];
    if (!item) return "";
    return (demo ? "Demo · " : "") + unread.length + " new · " + item.client.facilityName + " · " +
      item.quantity + " × " + item.specialty + " " + item.nurseType + " · " + item.unit + " · " + shift(item);
  }
  return Response.json({
    live: demo?"":summary(false), demo: demo?summary(true):"",
    stamp: createHash("sha256").update(JSON.stringify([requests, availability, documents])).digest("hex"),
  }, { headers: { "Cache-Control": "private, no-store" } });
}
