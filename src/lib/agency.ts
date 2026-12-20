import { checkSelect } from "@/lib/check-catalog";
import "server-only";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { makeWindow, shift, type Window } from "@/lib/shift-time";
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
export function activeMatches(now:Date) {
  return {
    where:{matchedAt:{not:null},declinedAt:null,punches:{none:{kind:"OUT"}},corrections:{none:{approved:true,clockOut:{not:null}}},
      request:{closedAt:null,endsAt:{gt:now},client:{archivedAt:null,status:{not:"INACTIVE"}}}},
    select:{acceptedAt:true,request:{select:{id:true,unit:true,startsAt:true,endsAt:true}}}
  } as const;
}
export function rosterSelect(now: Date) {
  return {
    ...workerSelect,
    availability: { where: { endsAt: { gt: now } }, orderBy: { startsAt: "asc" } },
    responses: activeMatches(now),
  } as const;
}
export const roster = (demo: boolean) => prisma.user.findMany({
  where: team(demo), select: rosterSelect(new Date()), orderBy: { lastName: "asc" },
});
export type Nurse = Awaited<ReturnType<typeof roster>>[number];
type Opening = Window & {id:string;nurseType:string;specialty:string;weeks:number|null};
export function signupIssue(nurse:Pick<Nurse,"nurseType"|"specialties"|"responses">, request:Opening) {
  if (nurse.nurseType !== request.nurseType) return "This opening requires "+request.nurseType+". Your profile lists "+nurse.nurseType+".";
  if (!nurse.specialties.includes(request.specialty)) return "This opening requires "+request.specialty+". Review your specialties in Profile.";
  const conflict=nurse.responses.find(({request:other})=>other.id!==request.id && other.startsAt<request.endsAt && other.endsAt>request.startsAt);
  if (!conflict) return "";
  return "Schedule conflict with "+(conflict.acceptedAt?"a confirmed shift":"a pending offer")+" · "+conflict.request.unit+" · "+shift(conflict.request)+".";
}
export function fit(nurse: Nurse, request: Opening, confirmed: boolean) {
  if (signupIssue(nurse,request)) return false;
  return confirmed || (!request.weeks && nurse.availability.some(a => a.startsAt <= request.startsAt && a.endsAt >= request.endsAt));
}
export const clientSummary = { select: { facilityName: true, city: true, isDemo: true } } as const;
