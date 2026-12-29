"use server";

import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";

import { prisma } from "@/lib/prisma";
import { staffId, value, team } from "@/lib/agency";
import { requireAgencyAdmin } from "@/lib/dal";

import { hashPassword, validateNewPassword } from "@/lib/password";
import { authenticateUser } from "@/lib/auth";
import {readPlan} from "@/lib/activation-skills";
import {activateRecord,sendOpenSkills} from "@/lib/activate-staff";
import { getPublicJobs } from "@/lib/data/public-jobs";
import {enqueue,office} from "@/lib/workflow-mail";
import { dispatchWorkflowMail } from "@/lib/staff-mail";
import { createSession } from "@/lib/session";

import {inviteAsUser,person,unavailable,type Outcome} from "@/lib/data/staff-invite";
export type {Outcome};
const digest=(token:string)=>createHash("sha256").update(token).digest("hex");
const received="Thank you. New applications go to Stat Workforce for review. If you already registered, use Staff sign-in to check your status. An invitation is required to access assignments.";

export async function applyForWork(_:Outcome,form:FormData):Promise<Outcome>{
  if(form.get("website")) return {message:received};
  const parsed=person.safeParse({...Object.fromEntries(form),specialty:form.getAll("specialty")});
  if(!form.has("specialty")) return {error:"Select at least one specialty."};
  const preference=value(form,"preference"),notes=value(form,"notes");
  if(!parsed.success || !["Registry","Travel","Both"].includes(preference) || notes.length>600)
    return {error:"Check your name, email, specialty and work preference."};
  const next=validateNewPassword(form);
  if(!next.password) return {error:next.error};
  const {email}=parsed.data;
  const job=value(form,"job");
  const opening=job?(await getPublicJobs()).find(j=>j.id===job):undefined;
  if(job&&!opening)return {error:"This opening has closed. Return to Travel contracts or start a general application."};
  if(job&&preference==="Registry")return {error:"Choose travel or both to apply for this contract."};
  const summary=opening?["Travel application",opening.specialty+" "+opening.nurseType,opening.city,opening.state,opening.startsAt.toLocaleDateString("en-US",{timeZone:"America/Los_Angeles"}),opening.weeks+" weeks",opening.id].filter(Boolean).join(" · "):"";
  try {
    const passwordHash=await hashPassword(next.password);
    if(!await unavailable(email)){
      const referral=value(form,"referral");
      const {count}=await prisma.$transaction(async tx=>{
        const result=await tx.staffEnrollment.createMany({
          data:[{...parsed.data,preference,notes:[summary,notes].filter(Boolean).join("\n"),passwordHash,
            travelAlerts: form.get("travelAlerts") === "yes",
            registryAlerts: form.get("registryAlerts") === "yes",
          }],skipDuplicates:true
        });
        if(result.count){
          await enqueue(tx,email,"Stat Workforce received your application",["Thank you for applying to Stat Workforce. Your application is ready for review.",summary,"If invited, you’ll receive a separate activation email.","Questions? Call (661) 235-3941."].filter(Boolean).join("\n\n"));
          await enqueue(tx,office,"New Stat Workforce nursing application",["A nursing application is ready for review.",summary,"https://statworkforce.com/admin/staff"].filter(Boolean).join("\n\n"));
        }
        if(result.count&&/^[a-f0-9]{24}$/.test(referral)){
          const referrer=await tx.user.findFirst({where:{...team(false),referralCode:referral},select:{id:true}});
          const application=referrer&&await tx.staffEnrollment.findUnique({where:{email},select:{id:true}});
          if(referrer&&application)await tx.employeeReferral.createMany({skipDuplicates:true,data:[{workerId:referrer.id,applicationId:application.id}]});
        }
        return result;
      });
      if (count) after(dispatchWorkflowMail);
    }
  } catch {return {error:"Couldn’t save your application. Try again or call (661) 235-3941."};}
  revalidatePath("/admin/staff");
  revalidatePath("/admin");
  return {message:received};
}

export async function inviteStaff(_:Outcome,form:FormData):Promise<Outcome>{
  const owner=await requireAgencyAdmin();
  return inviteAsUser(owner,form);
}

export async function manageEnrollment(id:string,action:string) {
  await requireAgencyAdmin();
  if(typeof id!=="string" || !id) return false;
  const clear={allowRecovery:false,resetDigest:null,resetUntil:null,resetVersion:null,tokenHash:null,expiresAt:null,sentAt:null};
  const result=action==="decline"
    ? await prisma.staffEnrollment.updateMany({where:{id,preference:{not:null},declinedAt:null},data:{...clear,workerId:null,declinedAt:new Date()}})
    : action==="restore"
    ? await prisma.staffEnrollment.updateMany({where:{id,declinedAt:{not:null}},data:{...clear,declinedAt:null}})
    : action==="revoke"
    ? await prisma.staffEnrollment.updateMany({where:{id,tokenHash:{not:null},preference:{not:null}},data:{...clear,workerId:null}})
    : action==="delete" ? await prisma.staffEnrollment.deleteMany({where:{id}}) : null;
  revalidatePath("/admin/staff");
  revalidatePath("/admin");
  return !!result?.count;
}

const expired="This invitation is invalid, expired or already used. Sign in or contact support@statworkforce.com for help.";
export async function activateStaff(_:Outcome,form:FormData):Promise<Outcome>{
  const token=value(form,"token");
  if(!/^[a-zA-Z0-9_-]{43}$/.test(token))return {error:expired};
  const tokenHash=digest(token);
  const record=await prisma.staffEnrollment.findUnique({where:{tokenHash}});
  if(record?.declinedAt || !record?.expiresAt || record.expiresAt<=new Date())return {error:expired};
  const email=value(form,"email").toLowerCase();
  if(email!==record.email)return {error:"Use the email address that received this invitation."};
  let passwordHash=record.passwordHash;
  if(record.workerId){
    const worker=await prisma.user.findFirst({
      where:{id:record.workerId,hospitalId:staffId,accountType:"WORKER",isActive:true,email:null},select:{badgeNumber:true}
    });
    if(!worker)return {error:expired};
    const auth=await authenticateUser(worker.badgeNumber,String(form.get("password")??""),"staff");
    if(!auth.ok || auth.user.id!==record.workerId)return {error:"Check your current staff password. After repeated attempts, wait 15 minutes."};
    passwordHash=auth.user.passwordHash;
  }else if(passwordHash){
    const auth=await authenticateUser(email,String(form.get("password")??""),"staff");
    if(auth.ok || auth.reason!=="pending" || auth.enrollmentId!==record.id)
      return {error:!auth.ok && auth.reason==="locked"?"Too many attempts. Try again in 15 minutes.":"Enter the password you chose at signup."};
  } else {
    const next=validateNewPassword(form);
    if(!next.password)return {error:next.error};
    passwordHash=await hashPassword(next.password);
  }
  const hash=passwordHash;
  let user;
  try {
    user=await prisma.$transaction(async tx=>{
      const claim=await tx.staffEnrollment.deleteMany({where:{id:record.id,skillPlan:{equals:record.skillPlan},tokenHash,passwordHash:record.passwordHash,declinedAt:null,expiresAt:{gt:new Date()}}});
      if(!claim.count)return null;
      const activated=await activateRecord(tx,record,hash);
      if(activated)await tx.employeeReferral.updateMany({where:{applicationId:record.id},data:{activatedAt:new Date()}});
      return activated;
    });
  }catch{return {error:"Couldn’t activate this account. Try signing in or contact Stat Workforce."};}
  if(!user)return {error:expired};
  sendOpenSkills(user);
  await createSession(user.id,"WORKER",user.passwordChangedAt);
  revalidatePath("/admin/staff");
  revalidatePath("/admin");
  redirect("/worker");
}

export async function saveActivationPlan(id:string,previous:string[],_:string,data:FormData){
  await requireAgencyAdmin();
  const plan=readPlan(data);
  const result=await prisma.staffEnrollment.updateMany({
    where:{id,declinedAt:null,skillPlan:{equals:previous}},data:{skillPlan:plan}
  });
  if(!result.count)return "This invitation changed. Refresh and check the staff profile.";
  revalidatePath("/admin/staff");
  revalidatePath("/admin");
  return "Saved.";
}
