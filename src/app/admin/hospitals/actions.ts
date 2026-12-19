"use server";

import { catalog } from "@/lib/check-catalog";
import { choices } from "@/lib/credential-tracker";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAgencyAdmin } from "@/lib/dal";
import { prisma } from "@/lib/prisma";

const optionalText = (max: number) => z.string().trim().max(max).transform((value) => value || null);
const optionalEmail = z.union([z.email(), z.literal("")]).transform((value) => value.toLowerCase() || null);
const statuses = ["PROSPECT", "INQUIRY_RECEIVED", "CONTACTED", "FOLLOW_UP_REQUIRED", "VENDOR_ONBOARDING", "CONTRACT_PENDING", "APPROVED", "ACTIVE_CLIENT", "INACTIVE"] as const;

const newHospitalSchema = z.object({
  facilityName: z.string().trim().min(2).max(160),
  healthSystem: optionalText(160),
  website: z.union([z.url({protocol: /^https?$/}), z.literal("")]).transform((value) => value || null),
  address: optionalText(240),
  city: optionalText(100),
  state: z.string().trim().length(2).transform((value) => value.toUpperCase()),
  primaryContactName: optionalText(120),
  primaryContactTitle: optionalText(120),
  primaryContactEmail: optionalEmail,
  primaryContactPhone: optionalText(40),
  staffingContactName: optionalText(120),
  staffingContactEmail: optionalEmail,
  staffingContactPhone: optionalText(40),
  procurementContactName: optionalText(120),
  procurementContactEmail: optionalEmail,
  hrContactName: optionalText(120),
  hrContactEmail: optionalEmail,
  vendorManagementSystem: optionalText(160),
  clearanceKeys:z.array(z.string()).transform(keys=>[...new Set(keys.filter(k=>!["UNIT","SKILLS","CLEARANCE"].includes(k)&&(catalog.some(g=>Object.hasOwn(g,k))||choices.some(([c])=>c===k))))]),
  vendorRequirements: optionalText(4000),
  insuranceRequirements: optionalText(2000),
  paymentTerms: optionalText(1000),
  internalNotes: optionalText(4000),
  followUpAt: z.union([z.iso.date(), z.literal("")]).transform((value) => value ? new Date(`${value}T00:00:00.000Z`) : null),
});

function parseForm<T extends z.ZodType>(schema: T, formData: FormData) {
  return schema.safeParse({...Object.fromEntries(formData),clearanceKeys:formData.getAll("clearance")});
}

export async function createAgencyHospital(formData: FormData) {
  await requireAgencyAdmin();
  const fields = parseForm(newHospitalSchema, formData);
  if (!fields.success) {
    const issue = fields.error.issues[0];
    return { error: "Check " + String(issue.path[0]).replace(/[A-Z]/g, letter => " " + letter.toLowerCase()) + ". " + issue.message };
  }
  const id = String(formData.get("record") ?? "");
  const intake=String(formData.get("intake")??"");
  const saved=await prisma.$transaction(async tx=>{
    let facilityId=id;
    if(intake){
      const response=await tx.hospitalIntake.findFirst({where:{id:intake,submittedAt:{not:null},reviewedAt:null},select:{source:true}});
      if(!response||(response.source.startsWith("crm:")&&response.source!=="crm:"+id))
        return {error:"Check this response and its destination."};
    }
    if (id) {
      const version = z.iso.datetime().safeParse(formData.get("version"));
      if (!version.success) return {error: "Reload this record."};
      const result = await tx.agencyHospital.updateMany({
        where: { id, updatedAt: new Date(version.data), archivedAt: null, isDemo: false },
        data: fields.data,
      });
      if (!result.count) return {error: "This record changed. Reload before saving."};
    } else {
      const existing = await tx.agencyHospital.findFirst({where: {
        facilityName: { equals: fields.data.facilityName, mode: "insensitive" },
        city: fields.data.city, state: fields.data.state, archivedAt:null, isDemo:false,
      },select:{id:true}});
      if (existing) return {error:"This facility is already in the CRM. Open its record to edit the details."};
      facilityId=(await tx.agencyHospital.create({ data: fields.data })).id;
    }
    if(intake)await tx.hospitalIntake.update({where:{id:intake,reviewedAt:null},data:{reviewedAt:new Date(),facilityId}});
    return null;
  },{isolationLevel:"Serializable"}).catch(()=>({error:"Refresh this profile before saving again."}));
  if(saved)return saved;
  revalidatePath("/admin/inquiries");
  revalidatePath("/admin");
  revalidatePath("/admin/hospitals");
  revalidatePath("/admin/action-center");
  redirect("/admin/hospitals?result=" + (id ? "updated" : "created"));
}

const updateHospitalSchema = z.object({
  hospitalId: z.string().cuid(),
  status: z.enum(statuses),
  followUpAt: z.union([z.iso.date(), z.literal("")]).transform((value) => value ? new Date(`${value}T00:00:00.000Z`) : null),
});

export async function updateAgencyHospital(formData: FormData) {
  await requireAgencyAdmin();
  const fields = parseForm(updateHospitalSchema, formData);
  if (!fields.success) redirect("/admin/hospitals?result=invalid");

  const { hospitalId, ...data } = fields.data;
  const { count } = await prisma.agencyHospital.updateMany({
    where: { id: hospitalId, isDemo: false, archivedAt: null,
      ...(data.status === "INACTIVE" ? {requests:{ none:{ closedAt:null, startsAt:{gt:new Date()} } }} : {}),
    },
    data,
  });
  if (!count && data.status === "INACTIVE") redirect("/admin/hospitals?result=outstanding");
  if (!count) redirect("/admin/hospitals?result=not-found");
  revalidatePath("/admin");
  revalidatePath("/admin/hospitals");
  revalidatePath("/admin/action-center");
  redirect("/admin/hospitals?result=updated");
}

const archiveSchema = z.object({ hospitalId: z.string().cuid() });

export async function archiveAgencyHospital(formData: FormData) {
  await requireAgencyAdmin();
  const fields = parseForm(archiveSchema, formData);
  if (!fields.success) redirect("/admin/hospitals?result=invalid");

  const { count } = await prisma.agencyHospital.updateMany({
    where: { id: fields.data.hospitalId, archivedAt: null, portalHospitalId: null, isDemo: false },
    data: { archivedAt: new Date() },
  });
  if (!count) redirect("/admin/hospitals?result=not-found");
  revalidatePath("/admin");
  revalidatePath("/admin/hospitals");
  revalidatePath("/admin/action-center");
  redirect("/admin/hospitals?result=archived");
}
