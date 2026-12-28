"use server";

import { z } from "zod";
import { respondForUser, decideOfferForUser } from "@/lib/data/agency-responses";
import { changeRequest } from "@/lib/data/manage-request";
import { alertOwner } from "@/lib/mobile-owner";
import { queueJobAlerts } from "@/lib/job-alerts";
import { queueEmployeeOpening, processEmployeePushes } from "@/lib/employee-push";
import { after } from "next/server";
import { dispatchJobAlerts, dispatchShiftNotices } from "@/lib/staff-mail";
import { choices } from "@/lib/credential-tracker";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAgencyAdmin } from "@/lib/dal";
import { clientUser, interval, nurseTypes, services, staffUser, team, value } from "@/lib/agency";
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

async function save(path: string, change: (tx: Prisma.TransactionClient) => Promise<string>, notify=false): Promise<never> {
  let message: string;
  try {
    message = await prisma.$transaction(change, { isolationLevel: "Serializable" });
    if(notify)after(async()=>{await Promise.allSettled([dispatchShiftNotices(),processEmployeePushes()]);});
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
        const prior=await tx.agencyRequest.findFirst({where:{id:edit,clientId:client.id,agencyListing:false},
          include:{responses:{where:{interestedAt:{not:null}},select:{workerId:true}}}});
        if(!prior)return "Request unavailable.";
        const revised=prior.specialty!==specialty||prior.nurseType!==nurseType||prior.unit!==unit||
          +prior.startsAt!==+slot.startsAt||+prior.endsAt!==+slot.endsAt||prior.weeks!==data.weeks||prior.weeklyHours!==data.weeklyHours;
        if(revised&&prior.responses.length)return "Staff have responded. Cancel and repost to change shift details.";
        const changed = await tx.agencyRequest.updateMany({
          where: {id:edit, agencyListing:false, contractId:null, clientId: client.id, closedAt:null, startsAt:{gt:new Date()}, responses:{none:{matchedAt:{not:null}}}},
          data: {...data, reviewedAt: null},
        });
        if (!changed.count) return "This request has changed or received a response. Refresh to see its status.";
        if(revised){
          const job=await tx.agencyRequest.findUniqueOrThrow({where:{id:edit}});
          await queueJobAlerts(tx,job);
          await queueEmployeeOpening(tx,job);
        }
        await alertOwner(tx,"Hospital request updated",client.facilityName+" · "+unit,edit);
      } else {
        const r=await tx.agencyRequest.create({data:{...data,agencyListing:false}});
        await queueJobAlerts(tx,r);
        await queueEmployeeOpening(tx,r);
        await alertOwner(tx,"New hospital request",client.facilityName+" · "+unit,r.id);
      }
      return null;
    }, { isolationLevel: "Serializable" });
  } catch { return { error: "Couldn’t confirm the request. Check your request list before retrying." }; }
  if (problem) return { error: problem };
  after(async()=>{await Promise.allSettled([dispatchJobAlerts(),processEmployeePushes()]);});
  finish("/hospital", edit ? "Request updated and sent for review." : "Request sent to matching staff. Stat Workforce confirms coverage.");
}

export async function cancelRequest(form: FormData) {
  const { client } = await clientUser();
  await save("/hospital", async tx => {
    const result = await tx.agencyRequest.updateMany({
      where: { id: value(form,"id"), agencyListing:false, contractId:null, clientId: client.id, closedAt: null, startsAt: { gt: new Date() }, responses: { none: { matchedAt: { not: null } } } },
      data: { closedAt: new Date() },
    });
    if(result.count)await alertOwner(tx,"Request cancelled",client.facilityName);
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
      await alertOwner(tx,"Availability updated",user.firstName+" "+user.lastName,undefined,undefined,user.id);
      return null;
    }, { isolationLevel: "Serializable" });
    if (error) return { error };
  } catch { return { error: "Couldn’t save your hours. Check availability and try again." }; }
  finish("/worker", edit ? "Availability updated." : "Availability shared with Stat Workforce.");
}

export async function respond(form: FormData) {
  const user = await staffUser();
  let message: string;
  try { message = await respondForUser(user, form); }
  catch (e) {
    if (!(e instanceof Error && "code" in e && ["P2034","P2002"].includes(String(e.code)))) throw e;
    message = "This record just changed. Please check it and try again.";
  }
  finish("/worker?tab=activity", message);
}

export async function decideOffer(form:FormData){
  const user=await staffUser();
  let message:string;
  try { message=await decideOfferForUser(user,form); after(dispatchShiftNotices); }
  catch(e){
    if (!(e instanceof Error && "code" in e && ["P2034","P2002"].includes(String(e.code)))) throw e;
    message = "This record just changed. Please check it and try again.";
  }
  finish("/worker?tab=activity",message);
}

export async function manageRequest(form: FormData) {
  await requireAgencyAdmin();
  const requestId = value(form,"id");
  const demo = false;
  const client=value(form,"client");
  const destination="/admin?"+new URLSearchParams({edit:requestId,...(client?{client}:{}),...(demo?{mode:"demo"}:{})});
  await save(destination, async tx => {
    return changeRequest(tx,form);
  },!demo);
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
    await prisma.user.update({where, data:{credentialChecklist:action==="defaults"?["AUTO","ONBOARDING"]:selected}});
    revalidatePath("/worker/credentials");
    finish(path,"Credential checklist updated.");
  } else if (action === "reschedule") {
    const due=value(form,"due");
    if(!z.iso.date().safeParse(due).success)finish(path,"Choose a valid deadline.");
    await prisma.agencyTask.updateMany({where:{id:value(form,"task"),workerId,doneAt:null},data:{dueAt:new Date(due)}});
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
