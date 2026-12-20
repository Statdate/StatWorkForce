import type { AgencyRequest, Prisma } from "@/generated/prisma/client";
import { team } from "./agency-scope";
import { prisma } from "./prisma";
import { shift } from "./shift-time";

const kindOf = (job: Pick<AgencyRequest, "weeks">) => job.weeks ? "TRAVEL" : "REGISTRY";

export async function queueJobAlerts(tx: Prisma.TransactionClient, job: AgencyRequest) {
  if (!job.agencyListing && (job.weeks || !await tx.agencyHospital.findFirst({
    where:{id:job.clientId,portalHospitalId:{not:null},isDemo:false,archivedAt:null,status:{not:"INACTIVE"}},select:{id:true}
  }))) return;
  const subscriptions = await tx.jobSubscription.findMany({
    where: {
      kind: kindOf(job),
      worker: { ...team(false), nurseType: job.nurseType, specialties: { has: job.specialty } },
    },
    select: { id: true, email: true, worker: { select: { email: true } } },
  });
  const data = subscriptions.filter(s => s.email === s.worker.email)
    .map(s => ({ requestId: job.id, subscriptionId: s.id }));
  if (data.length) await tx.jobAlert.createMany({ data, skipDuplicates: true });
}

type Deliver = (email: string, subject: string, text: string) => Promise<string>;
type Key = { requestId: string; subscriptionId: string };
const minute = 60_000;

async function sendOne(key: Key, deliver: Deliver) {
  // A short lease lets another process recover a job after a server restart.
  const now = new Date();
  const claim = await prisma.jobAlert.updateMany({
    where: { ...key, nextAttemptAt: { lte: now }, acceptedAt: null },
    data: { nextAttemptAt: new Date(+now + 5 * minute), attempts: { increment: 1 } },
  });
  if (!claim.count) return;
  const alert = await prisma.jobAlert.findUnique({
    where: { requestId_subscriptionId: key },
    select: {
      attempts: true,
      subscription: { select: {
        kind: true, email: true,
        worker: { select: {
          id: true, email: true, hospitalId: true, accountType: true, isActive: true,
          specialties: true, nurseType: true,
        } },
      } },
      request: { select: {
        agencyListing:true, weeks: true, weeklyHours: true, quantity: true, specialty: true, nurseType: true,
        startsAt: true, endsAt: true, closedAt: true,
        client: { select: { portalHospitalId:true, isDemo: true, archivedAt: true, city: true, status: true } },
        responses: { select: { workerId: true, matchedAt: true } },
      } },
    },
  });
  if (!alert) return; // Unsubscribing also removes queued deliveries.
  const { request: job, subscription: { worker, email, kind }, attempts } = alert;
  const live = team(false);
  if ((!job.agencyListing && (job.weeks || !job.client.portalHospitalId)) || worker.hospitalId !== live.hospitalId || worker.accountType !== live.accountType ||
      !worker.isActive || worker.email !== email || worker.nurseType !== job.nurseType ||
      !worker.specialties.includes(job.specialty) || kindOf(job) !== kind ||
      job.client.isDemo || job.client.archivedAt || job.client.status === "INACTIVE" ||
      job.closedAt || job.startsAt <= new Date() || job.responses.some(r => r.workerId === worker.id) ||
      job.responses.filter(r => r.matchedAt).length >= job.quantity) {
    await prisma.jobAlert.deleteMany({ where: key });
    return;
  }
  const travel = kind === "TRAVEL";
  const label = travel ? "travel job" : "registry shift";
  const subject = "New " + label + " · " + job.specialty + " " + job.nurseType + " | Stat Workforce";
  const body = [
    "New " + label + " for " + job.specialty + " " + job.nurseType + (job.client.city ? " in " + job.client.city : ""),
    (travel ? "First shift · " : "") + shift(job),
    travel ? job.weeks + " weeks · " + job.weeklyHours + " hours per week" : "",
    "View the opening and " + (travel ? "submit interest" : "volunteer") + " in your staff portal.",
    "https://statworkforce.com/worker?job=" + encodeURIComponent(key.requestId),
    "Please wait for confirmation from Stat Workforce before reporting.",
    "You chose " + label + " alerts. Unsubscribe from these alerts at",
    "https://statworkforce.com/unsubscribe#" + key.subscriptionId,
    "Stat Workforce | (661) 235-3941 | support@statworkforce.com",
  ].filter(Boolean).join("\n\n");
  const accepted = attempts <= 3 && await deliver(email, subject, body) === "accepted";
  await prisma.jobAlert.updateMany({
    where: { ...key, attempts },
    data: {
      acceptedAt: accepted ? new Date() : null,
      nextAttemptAt: accepted || attempts >= 3 ? null : new Date(Date.now() + (attempts === 1 ? 2 : 10) * minute),
    },
  });
}

export async function processJobAlerts(deliver: Deliver) {
  const due = await prisma.jobAlert.findMany({
    where: { nextAttemptAt: { lte: new Date() }, acceptedAt: null },
    orderBy: { nextAttemptAt: "asc" }, take: 30,
    select: { subscriptionId: true, requestId: true },
  });
  for (let i = 0; i < due.length; i += 3) {
    await Promise.all(due.slice(i, i + 3).map(key => sendOne(key, deliver)));
  }
}
