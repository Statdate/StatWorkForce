"use server";

import { choices } from "@/lib/credential-tracker";
import { after } from "next/server";
import { queueJobAlerts } from "@/lib/job-alerts";
import { dispatchJobAlerts } from "@/lib/staff-mail";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAgencyAdmin } from "@/lib/dal";
import { clientUser, demoId, fit, interval, nurseTypes, rosterSelect, services, staffUser, team, value } from "@/lib/agency";
import type { Prisma } from "@/generated/prisma/client";

function finish(path: string, message: string): never {
  revalidatePath("/admin");
  revalidatePath("/worker");
  revalidatePath("/worker/availability");
  revalidatePath("/hospital");
  revalidatePath("/admin/staff");
  revalidatePath("/admin/hospitals");
  redirect(path + (path.includes("?") ? "&" : "?") + "notice=" + encodeURIComponent(message));
}

async function save(path: string, change: (tx: Prisma.TransactionClient) => Promise<string>): Promise<never> {
  let message: string;
  try {
    message = await prisma.$transaction(change, { isolationLevel: "Serializable" });
  } catch (e) {
    if (!(e instanceof Error && "code" in e && ["P2034","P2002"].includes(String(e.code)))) throw e;
    message = "This record just changed. Please check it and try again.";
  }
  finish(path, message);
}
const timeError = "Choose a future shift with distinct start and end times. Avoid ambiguous daylight saving hours.";
export async function submitRequest(form: FormData) {
  const { client } = await clientUser();
  const slot = interval(form);
  if (!slot) return { error: timeError };
  const travel = value(form,"kind") === "travel";
  const quantity = Number(value(form,"quantity")), weeks = Number(value(form,"weeks")), weeklyHours = Number(value(form,"weeklyHours"));
  const unit = value(form,"unit"), specialty = value(form,"specialty"), nurseType = value(form,"nurseType"), notes = value(form,"notes");
  const valid = (n: number, max: number) => Number.isInteger(n) && n > 0 && n <= max;
  if (!valid(quantity, 100) || !unit || unit.length > 100 || notes.length > 500 || !nurseTypes.includes(nurseType) ||
    !services.includes(specialty) || (travel && (!valid(weeks,52) || !valid(weeklyHours,168)))) {
    return { error: "Check the unit, specialty, headcount and contract details." };
  }
  const edit = value(form,"edit");
  const data = { ...slot, unit, specialty, nurseType, quantity, clientId: client.id, notes,
    weeks: travel ? weeks : null, weeklyHours: travel ? weeklyHours : null };
  let problem: string | null;
  try {
    problem = await prisma.$transaction(async tx=>{
      const existing = await tx.agencyRequest.findFirst({where: {
        clientId: client.id, ...slot, unit: { equals: unit, mode: "insensitive" }, specialty, nurseType,
        weeks: data.weeks, closedAt: null, id: { not: edit },
      }, select: {id:true}});
      if (existing) return "This shift is already listed. Change its headcount instead of submitting a duplicate.";
      if (edit) {
        const changed = await tx.agencyRequest.updateMany({
          where: {id:edit, clientId: client.id, closedAt:null, startsAt:{gt:new Date()}, responses:{none:{}}},
          data: {...data, reviewedAt: null},
        });
        if (!changed.count) return "This request has changed or received a response. Refresh to see its status.";
      } else {
        const request = await tx.agencyRequest.create({data});
        if (!client.isDemo) await queueJobAlerts(tx, request);
      }
      return null;
    }, { isolationLevel: "Serializable" });
  } catch { return { error: "Couldn’t confirm the request. Check your request list before retrying." }; }
  if (problem) return { error: problem };
  if (!edit && !client.isDemo) after(dispatchJobAlerts);
  finish("/hospital", edit ? "Request updated and sent for review." : "Request sent to Stat Workforce. Track it below.");
}

export async function cancelRequest(form: FormData) {
  const { client } = await clientUser();
  await save("/hospital", async tx => {
    const result = await tx.agencyRequest.updateMany({
      where: { id: value(form,"id"), clientId: client.id, closedAt: null, startsAt: { gt: new Date() }, responses: { none: { matchedAt: { not: null } } } },
      data: { closedAt: new Date() },
    });
    return result.count ? "Request cancelled." : "Contact Stat Workforce to change a matched or past request.";
  });
}

export async function removeAvailability(form: FormData) {
  const user = await staffUser();
  const id = value(form, "remove");
  if (id) {
    await prisma.agencyAvailability.deleteMany({ where: { id, workerId: user.id } });
    finish("/worker", "Availability removed. Existing shift responses are unchanged.");
  }
}

export async function availability(form: FormData) {
  const user = await staffUser();
  const slot = interval(form);
  if (!slot) return { error: timeError };
  const edit = value(form, "edit");
  try {
    const error = await prisma.$transaction(async tx=>{
      const overlap = await tx.agencyAvailability.findFirst({ where: { workerId: user.id, id: { not: edit },
        startsAt: { lt: slot.endsAt }, endsAt: { gt: slot.startsAt } } });
      if (overlap) return "These hours overlap an existing window. Edit that window or choose another time.";
      if (edit) {
        const updated = await tx.agencyAvailability.updateMany({ where: { id: edit, workerId: user.id }, data: slot });
        if (!updated.count) return "Availability changed. Refresh and try again.";
      } else await tx.agencyAvailability.create({ data: { ...slot, workerId: user.id } });
      return null;
    }, { isolationLevel: "Serializable" });
    if (error) return { error };
  } catch { return { error: "Couldn’t save your hours. Check availability and try again." }; }
  finish("/worker", edit ? "Availability updated." : "Availability shared with Stat Workforce.");
}

export async function respond(form: FormData) {
  const user = await staffUser();
  const requestId = value(form,"id"), workerId = user.id;
  await save("/worker?tab=activity", async tx => {
    const request = await tx.agencyRequest.findFirst({
      where: { id: requestId, client: { isDemo: user.hospitalId === demoId, archivedAt: null, status: { not: "INACTIVE" } }, closedAt: null, startsAt: { gt: new Date() } },
      include: { responses: true },
    });
    if (!request) return "That assignment is no longer open.";
    const mine = request.responses.find(r => r.workerId === workerId);
    if (mine?.matchedAt) return "Contact Stat Workforce to change your match.";
    if (value(form,"withdraw")) {
      await tx.agencyResponse.deleteMany({ where: { requestId, workerId, matchedAt: null } });
      return "Response withdrawn.";
    }
    if (request.responses.filter(r => r.matchedAt).length >= request.quantity) return "All openings are matched.";
    const worker = await tx.user.findUniqueOrThrow({ where: { id: workerId }, select: rosterSelect(new Date()) });
    if (!fit(worker, request, true)) return "Check your specialty, role and existing matches with Stat Workforce.";
    if (!mine) await tx.agencyResponse.create({ data: { requestId, workerId, interestedAt: new Date() } });
    return request.weeks ? "Travel interest sent. Stat Workforce will review your inquiry." : "You volunteered for this shift. Await confirmation before reporting.";
  });
}

export async function manageRequest(form: FormData) {
  await requireAgencyAdmin();
  const requestId = value(form,"id"), workerId = value(form,"worker"), action = value(form,"action");
  const demo = value(form,"mode") === "demo";
  await save(demo ? "/admin?mode=demo" : "/admin", async tx => {
    const request = await tx.agencyRequest.findFirst({
      where: { id: requestId, client: { isDemo: demo, archivedAt: null }, closedAt: null, startsAt: { gt: new Date() } },
      include: { responses: true },
    });
    if (!request) return "That request is no longer open.";
    const reviewedAt = new Date();
    if (action === "review") {
      await tx.agencyRequest.update({ where: { id: requestId }, data: { reviewedAt } });
      return "Request reviewed.";
    }
    const key = { requestId, workerId };
    const response = request.responses.find(r => r.workerId === workerId);
    if (action === "release" && response?.matchedAt) {
      if (response.interestedAt) await tx.agencyResponse.update({ where: { requestId_workerId: key }, data: { matchedAt: null } });
      else await tx.agencyResponse.delete({ where: { requestId_workerId: key } });
      return "Match removed. The opening is available again.";
    }
    if (action !== "match" || response?.matchedAt || request.responses.filter(r => r.matchedAt).length >= request.quantity) return "Check remaining openings.";
    const worker = await tx.user.findFirst({ where: { id: workerId, ...team(demo) }, select: rosterSelect(reviewedAt) });
    if (!worker || !fit(worker, request, !!response?.interestedAt)) return "Check availability, role, specialty and other matches.";
    await tx.agencyResponse.upsert({ where: { requestId_workerId: key }, create: { ...key, matchedAt: reviewedAt }, update: { matchedAt: reviewedAt } });
    await tx.agencyRequest.update({ where: { id: requestId }, data: { reviewedAt } });
    return "Match saved. Confirm eligibility and final arrangements separately.";
  });
}

export async function staffUpdate(form: FormData) {
  await requireAgencyAdmin();
  const workerId = value(form,"worker"), demo = value(form,"mode") === "demo";
  const path = "/admin/staff" + (value(form,"profile")==="1" ? "/"+encodeURIComponent(workerId) : "") + (demo?"?mode=demo":"");
  const where = { id: workerId, ...team(demo) };
  if (!await prisma.user.findFirst({ where, select: { id: true } })) redirect("/unauthorized");
  const action = value(form,"action");
  if (action === "requirements" || action === "defaults") {
    const selected = choices.filter(([key]) => form.getAll("required").includes(key)).map(([key])=>key);
    await prisma.user.update({where, data:{credentialChecklist:action==="defaults"?["AUTO"]:selected}});
    revalidatePath("/worker/credentials");
    finish(path,"Credential checklist updated.");
  } else if (action === "done") {
    await prisma.agencyTask.updateMany({ where: { id: value(form,"task"), workerId, doneAt: null }, data: { doneAt: new Date() } });
  } else if (action === "add") {
    const title = value(form,"title"), due = value(form,"due");
    if (!title || title.length > 140 || !/^\d{4}-\d\d-\d\d$/.test(due) || !Number.isFinite(Date.parse(due))) finish(path, "Check the task and due date.");
    await prisma.agencyTask.create({ data: { workerId, title, dueAt: new Date(due) } });
  } else {
    const phone = value(form,"phone"), units = value(form,"units"), specialties = services.filter(s => form.getAll("specialty").includes(s));
    const nurseType = value(form,"nurseType");
    if (!specialties.length || !nurseTypes.includes(nurseType) || phone.length > 40 || units.length > 200) finish(path,"Check the profile and select at least one specialty.");
    await prisma.user.update({ where, data: { phone, nurseType, specialties, serviceUnits: units.split(",").map(u => u.trim()).filter(Boolean) } });
  }
  finish(path, "Staff record updated.");
}
