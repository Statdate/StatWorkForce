import "server-only";
import { services } from "@/lib/agency";
import { prisma } from "@/lib/prisma";
import { normalizeState } from "@/lib/us-states";

export type JobSearchParams = Record<string, string | string[] | undefined>;

export function jobFilters(query: JobSearchParams) {
  const specialty = typeof query.specialty === "string" ? query.specialty.trim() : "";
  return {
    specialty: services.find(service => service.toLowerCase() === specialty.toLowerCase()) ?? "",
    state: normalizeState(query.state),
    kind: query.kind === "travel" || query.kind === "per-diem" ? query.kind : "",
  } as const;
}

export async function getPublicJobs() {
  const now = new Date();
  const rows = await prisma.agencyRequest.findMany({
    where: {
      agencyListing: true, closedAt: null,
      startsAt: { gt: now },
      endsAt: { gt: now },
      client: {
        isDemo: false,
        archivedAt: null,
        status: { in: ["APPROVED", "ACTIVE_CLIENT"] },
      },
    },
    select: {
      id: true,
      specialty: true,
      nurseType: true,
      startsAt: true,
      weeks: true,
      weeklyHours: true,
      quantity: true,
      client: { select: { city: true, state: true } },
      _count: { select: { responses: { where: { matchedAt: { not: null } } } } },
    },
    orderBy: [{ startsAt: "asc" }, { id: "asc" }],
  });

  return rows
    .filter(row => row.quantity > row._count.responses)
    .map(({ id, specialty, nurseType, startsAt, weeks, weeklyHours, client }) => ({
      id, specialty, nurseType, startsAt, weeks, weeklyHours,
      city: client.city,
      state: normalizeState(client.state),
    }));
}

export function matchesJobFilters(
  job: Awaited<ReturnType<typeof getPublicJobs>>[number],
  { specialty, state, kind }: ReturnType<typeof jobFilters>,
) {
  return (!specialty || job.specialty === specialty)
    && (!state || job.state === state)
    && (!kind || (kind === "travel" ? (job.weeks ?? 0) > 0 : job.weeks === null));
}
