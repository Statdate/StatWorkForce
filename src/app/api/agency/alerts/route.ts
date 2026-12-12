import { getApiUser, isAgencyAdmin } from "@/lib/dal";
import { shift } from "@/lib/agency";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const user = await getApiUser();
  if (!user || !isAgencyAdmin(user)) return new Response(null, { status: 403 });
  const requests = await prisma.agencyRequest.findMany({
    where: { client: { archivedAt: null }, startsAt: { gt: new Date() }, closedAt: null },
    select: { id: true, startsAt: true, endsAt: true, reviewedAt: true, specialty: true, nurseType: true, quantity: true,
      client: { select: { isDemo: true, facilityName: true } }, _count: { select: { responses: true } } },
    orderBy: { createdAt: "desc" },
  });
  const item = requests.find(r => !r.reviewedAt && !r.client.isDemo);
  return Response.json({
    summary: item ? item.client.facilityName + " · " + item.quantity + " × " + item.specialty + " " + item.nurseType + " · " + shift(item) : "",
    count: requests.filter(r => !r.reviewedAt && !r.client.isDemo).length,
    stamp: requests.map(r => r.id + "/" + r._count.responses + "/" + Number(!!r.reviewedAt)).join(","),
  }, { headers: { "Cache-Control": "private, no-store" } });
}
