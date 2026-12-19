import { checkSelect } from "@/lib/check-catalog";
import "server-only";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { makeWindow, type Window } from "@/lib/shift-time";
export { localDate, day, shift, type Window } from "@/lib/shift-time";

import { isStaff, team } from "./agency-scope";
export { isStaff, team, staffId, demoId } from "./agency-scope";
export const nurseTypes = ["RN", "LVN", "CNA", "Surgical tech", "Other"];
export const services = ["PACU", "PreOp", "Perioperative", "OR", "ICU", "Telemetry", "Med-Surg", "ED", "Endoscopy / GI", "Ambulatory surgery", "Other"];
export const dateOnly = (d: Date) => d.toLocaleDateString("en-US", { timeZone: "UTC", dateStyle: "medium" });
export const value = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
export function interval(form: FormData) {
  const slot = makeWindow(value(form,"date"),value(form,"start"),value(form,"end"));
  return slot && slot.startsAt > new Date() ? slot : undefined;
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
  if (!client || client.isDemo || client.archivedAt || client.status === "INACTIVE") redirect("/unauthorized");
  return { user, client };
}

export const workerSelect = {
  id: true, firstName: true, lastName: true, email:true, badgeNumber: true, phone: true, nurseType: true,
  specialties: true, serviceUnits: true, agencyChecks:{where:{active:true},select:checkSelect}, credentialChecklist: true,
  credentials: { where: { deletedAt: null }, select: { id: true, type: true, customName: true, expirationDate: true, fileName: true, fileMimeType:true, updatedAt:true, reviewStatus:true, reviewedAt:true, issueDate: true, fileUploadedAt: true, issuingBody: true, credentialNumber: true }, orderBy: { expirationDate: "asc" } },
  assessments:{where:{closedAt:null},select:{id:true,specialty:true,submittedAt:true,approvedAt:true,expires:true}},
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
export function fit(nurse: Nurse, request: Window & { id: string; nurseType: string; specialty: string; weeks: number | null }, confirmed: boolean) {
  if (nurse.nurseType !== request.nurseType || !nurse.specialties.includes(request.specialty)) return false;
  if (nurse.responses.some(({ request: other }) => other.id !== request.id && other.startsAt < request.endsAt && other.endsAt > request.startsAt)) return false;
  return confirmed || (!request.weeks && nurse.availability.some(a => a.startsAt <= request.startsAt && a.endsAt >= request.endsAt));
}
export const clientSummary = { select: { facilityName: true, city: true, isDemo: true } } as const;
