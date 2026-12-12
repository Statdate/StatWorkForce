import "server-only";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { parsePacificTime } from "@/app/admin/staffing-options";

export const staffId = "sw-agency-staff";
export const demoId = "sw-demo-staff";
export const isStaff = (id: string) => id === staffId || id === demoId;
export const team = (demo: boolean) => ({
  hospitalId: demo ? demoId : staffId, accountType: "WORKER" as const, isActive: true,
});
export const nurseTypes = ["RN", "LVN", "CNA", "Surgical tech", "Other"];
export const services = ["PACU", "PreOp", "Perioperative", "OR", "ICU", "Telemetry", "Med-Surg", "ED", "Other"];
export const day = 86400000;
export const localDate = (d: Date) => d.toLocaleDateString("sv-SE", { timeZone: "America/Los_Angeles" });
export const dateOnly = (d: Date) => d.toLocaleDateString("en-US", { timeZone: "UTC", dateStyle: "medium" });
export type Window = { startsAt: Date; endsAt: Date };
export function shift(slot: Window) {
  const format = (d: Date, date: boolean) => d.toLocaleString("en-US", {
    timeZone: "America/Los_Angeles", hour: "numeric", minute: "2-digit",
    ...(date ? { month: "short", day: "numeric", weekday: "short" } as const : {}),
  });
  return format(slot.startsAt, true) + " – " + format(slot.endsAt, localDate(slot.startsAt) !== localDate(slot.endsAt)) + " PT";
}
export const value = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
export function interval(form: FormData) {
  const date = value(form, "date"), start = value(form, "start"), end = value(form, "end");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d\d:\d\d$/.test(start) || !/^\d\d:\d\d$/.test(end)) return;
  const startsAt = parsePacificTime(date + "T" + start);
  if (!startsAt || startsAt <= new Date() || start === end) return;
  const last = end < start ? new Date(new Date(date).getTime() + day).toISOString().slice(0,10) : date;
  const endsAt = parsePacificTime(last + "T" + end);
  if (!endsAt || endsAt <= startsAt) return;
  return { startsAt, endsAt };
}

export async function staffUser() {
  const user = await requireRole("WORKER");
  if (!isStaff(user.hospitalId)) redirect("/unauthorized");
  return user;
}

export async function clientUser() {
  const user = await requireRole("MANAGER");
  const client = await prisma.agencyHospital.findUnique({
    where: { portalHospitalId: user.hospitalId },
    select: { id: true, facilityName: true, isDemo: true, archivedAt: true, status: true },
  });
  if (!client || client.archivedAt || client.status === "INACTIVE") redirect("/unauthorized");
  return { user, client };
}

export const workerSelect = {
  id: true, firstName: true, lastName: true, badgeNumber: true, phone: true, nurseType: true,
  specialties: true, serviceUnits: true,
  credentials: { where: { deletedAt: null }, select: { id: true, type: true, customName: true, expirationDate: true, fileName: true, issuingBody: true, credentialNumber: true }, orderBy: { expirationDate: "asc" } },
  agencyTasks: { where: { doneAt: null }, orderBy: { dueAt: "asc" }, select: { id: true, title: true, dueAt: true } },
} as const;
export function rosterSelect(now: Date) {
  return {
    ...workerSelect,
    availability: { where: { endsAt: { gt: now } }, orderBy: { startsAt: "asc" } },
    responses: { where: { matchedAt: { not: null }, request: { closedAt: null, endsAt: { gt: now } } },
      select: { request: { select: { id: true, startsAt: true, endsAt: true } } } },
  } as const;
}
export const roster = (demo: boolean) => prisma.user.findMany({
  where: team(demo), select: rosterSelect(new Date()), orderBy: { lastName: "asc" },
});
export type Nurse = Awaited<ReturnType<typeof roster>>[number];
export function fit(nurse: Nurse, request: Window & { id: string; nurseType: string; specialty: string; weeks: number | null }, volunteered: boolean) {
  if (nurse.nurseType !== request.nurseType || !nurse.specialties.includes(request.specialty)) return false;
  if (nurse.responses.some(({ request: other }) => other.id !== request.id && other.startsAt < request.endsAt && other.endsAt > request.startsAt)) return false;
  return volunteered || (!request.weeks && nurse.availability.some(a => a.startsAt <= request.startsAt && a.endsAt >= request.endsAt));
}
export const clientSummary = { select: { facilityName: true, city: true, isDemo: true } } as const;
