"use server";

import { randomBytes,createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { staffId, nurseTypes, services, value, team } from "@/lib/agency";
import { requireAgencyAdmin } from "@/lib/dal";
import { ownerEmail } from "@/lib/agency-owner";
import { hashPassword, validateNewPassword } from "@/lib/password";
import { authenticateUser } from "@/lib/auth";
import {readPlan} from "@/lib/activation-skills";
import {activateRecord,sendOpenSkills} from "@/lib/activate-staff";
import { getPublicJobs } from "@/lib/data/public-jobs";
import {enqueue,office} from "@/lib/workflow-mail";
import { sendInvitation, dispatchWorkflowMail } from "@/lib/staff-mail";
import { createSession } from "@/lib/session";

const person=z.object({
  email:z.string().trim().toLowerCase().max(254).pipe(z.email()),
  firstName:z.string().trim().min(1).max(60),
  lastName:z.string().trim().min(1).max(60),
  nurseType:z.enum(nurseTypes),specialty:z.array(z.enum(services)).min(1).max(services.length),
}).transform(({specialty,...rest})=>{
  const [primary,...additionalSpecialties]=Array.from(new Set(specialty));
  return {...rest,specialty:primary,additionalSpecialties};
});
const digest=(token:string)=>createHash("sha256").update(token).digest("hex");
const unavailable=async(email:string)=>email===ownerEmail() || !!await prisma.user.findFirst({
  where:{email:{equals:email,mode:"insensitive"}},select:{id:true}
});
export type Outcome={error?:string; message?:string; link?:string};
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
  await requireAgencyAdmin();
  const id=value(form,"request");
  const workerId=value(form,"existing");
  const token=randomBytes(32).toString("base64url");
  const tokenHash=digest(token);
  const invitation={resetDigest:null,resetUntil:null,resetVersion:null,tokenHash,expiresAt:new Date(Date.now()+48*3600000),sentAt:null};
  const parsed=person.safeParse({...Object.fromEntries(form),specialty:form.getAll("specialty")});
  if(!workerId && !id && !form.has("specialty")) return {error:"Select at least one specialty."};
  if(!workerId && !id && !parsed.success) return {error:"Enter a first name, last name, valid email, staff type and specialty."};
  try {
    const record=id?await prisma.staffEnrollment.findUnique({where:{id}}):null;
    if(id && (!record || record.declinedAt)) return {error:"This invitation has changed. Refresh the page."};
    const existing=record?.workerId || (!id && workerId);
    const worker=existing?await prisma.user.findFirst({
      where:{id:existing,hospitalId:staffId,accountType:"WORKER",isActive:true,email:null},
      select:{firstName:true,lastName:true,nurseType:true,specialties:true}
    }):null;
    if(existing && !worker)return {error:"Check this staff record before inviting."};
    const email=record?.email ?? value(form,"email").toLowerCase();
    if(email.length>254 || !z.email().safeParse(email).success)return {error:"Enter a valid staff email."};
    if(await unavailable(email))return {error:"This email belongs to an existing account. Check the staff roster."};
    if(record){
      const result=await prisma.staffEnrollment.updateMany({
        where:{id,tokenHash:record.tokenHash,declinedAt:null},data:invitation
      });
      if(!result.count)return {error:"Someone already updated this invitation. Please refresh."};
    }else if(worker && workerId){
      const {firstName,lastName,nurseType,specialties}=worker;
      // Rotate the prior signup link so it cannot create a second staff account.
      const signup=await prisma.staffEnrollment.findUnique({where:{email}});
      if(signup){
        const linked=await prisma.staffEnrollment.updateMany({
          where:{id:signup.id,email,tokenHash:signup.tokenHash,workerId:null,declinedAt:null,
            preference:{not:null},nurseType,firstName:{equals:firstName,mode:"insensitive"},
            lastName:{equals:lastName,mode:"insensitive"}},
          data:{workerId,...invitation}
        });
        if(!linked.count)return {error:"Check the name, staff type and invitation under Applications & invitations."};
      }else await prisma.staffEnrollment.create({data:{workerId,firstName,lastName,nurseType,specialty:specialties[0]??"Other",additionalSpecialties:specialties.slice(1),email,...invitation}});
    }else{
      await prisma.staffEnrollment.create({data:{...parsed.data!,...invitation,skillPlan:readPlan(form)}});
    }
    const mode=worker?"migrate":record?.passwordHash?"confirm":"setup";
    const link="https://statworkforce.com/activate#"+mode+"."+token;
    const sent=await sendInvitation(email,link,mode);
    if(sent)await prisma.staffEnrollment.updateMany({where:{tokenHash},data:{sentAt:new Date()}});
    revalidatePath("/admin/staff");
    revalidatePath("/admin");
    return sent ? {message:"Gmail accepted the invitation for "+email+". The link expires in 48 hours."}
      : {message:"Invitation saved for "+email+". Email delivery wasn’t confirmed. Resend after checking Gmail or copy this private link for the recipient. It expires in 48 hours.",link};
  } catch(e){
    if(e instanceof Error && "code" in e && e.code==="P2002")return {error:"An application or invitation already exists for that email. Review it below."};
    return {error:"Couldn’t confirm the invitation. Check the list before retrying."};
  }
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
