"use server";

import { randomBytes,createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { staffId, nurseTypes, services, value } from "@/lib/agency";
import { requireAgencyAdmin } from "@/lib/dal";
import { ownerEmail } from "@/lib/agency-owner";
import { hashPassword, validateNewPassword } from "@/lib/password";
import { authenticateUser } from "@/lib/auth";
import { sendInvitation } from "@/lib/staff-mail";
import { createSession } from "@/lib/session";

const person=z.object({
  email:z.string().trim().toLowerCase().max(254).pipe(z.email()),
  firstName:z.string().trim().min(1).max(60),
  lastName:z.string().trim().min(1).max(60),
  nurseType:z.enum(nurseTypes),specialty:z.enum(services),
});
const digest=(token:string)=>createHash("sha256").update(token).digest("hex");
const unavailable=async(email:string)=>email===ownerEmail() || !!await prisma.user.findFirst({
  where:{email:{equals:email,mode:"insensitive"}},select:{id:true}
});
export type Outcome={error?:string; message?:string; link?:string};
const received="Thank you. New applications go to Stat Workforce for review. If you already registered, use Staff sign-in to check your status. An invitation is required to access assignments.";

export async function applyForWork(_:Outcome,form:FormData):Promise<Outcome>{
  if(form.get("website")) return {message:received};
  const parsed=person.safeParse(Object.fromEntries(form));
  const preference=value(form,"preference"),notes=value(form,"notes");
  if(!parsed.success || !["Registry","Travel","Both"].includes(preference) || notes.length>600)
    return {error:"Check your name, email, specialty and work preference."};
  const next=validateNewPassword(form);
  if(!next.password) return {error:next.error};
  const {email}=parsed.data;
  try {
    const passwordHash=await hashPassword(next.password);
    if(!await unavailable(email)){
      await prisma.staffEnrollment.createMany({
        data:[{...parsed.data,preference,notes,passwordHash}],skipDuplicates:true
      });
    }
  } catch {return {error:"Couldn’t save your application. Try again or call (661) 235-3941."};}
  revalidatePath("/admin/staff");
  revalidatePath("/admin");
  return {message:received};
}

export async function inviteStaff(_:Outcome,form:FormData):Promise<Outcome>{
  await requireAgencyAdmin();
  const id=value(form,"request");
  const token=randomBytes(32).toString("base64url");
  const tokenHash=digest(token);
  const invitation={tokenHash,expiresAt:new Date(Date.now()+48*3600000),sentAt:null};
  const parsed=person.safeParse(Object.fromEntries(form));
  if(!id && !parsed.success) return {error:"Enter a first name, last name, valid email, staff type and specialty."};
  try {
    const record=id?await prisma.staffEnrollment.findUnique({where:{id}}):null;
    if(id && !record) return {error:"This invitation has changed. Refresh the page."};
    const email=record?.email ?? parsed.data!.email;
    if(await unavailable(email))return {error:"This email belongs to an existing account. Check the staff roster."};
    if(record){
      const result=await prisma.staffEnrollment.updateMany({
        where:{id,tokenHash:record.tokenHash},data:invitation
      });
      if(!result.count)return {error:"Someone already updated this invitation. Please refresh."};
    }else{
      await prisma.staffEnrollment.create({data:{...parsed.data!,...invitation}});
    }
    const link="https://statworkforce.com/activate#"+(record?.passwordHash?"confirm.":"setup.")+token;
    const sent=await sendInvitation(email,link,!!record?.passwordHash);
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

export async function cancelInvitation(form:FormData){
  await requireAgencyAdmin();
  await prisma.staffEnrollment.updateMany({where:{id:value(form,"request"),tokenHash:{not:null}},
    data:{tokenHash:null,expiresAt:null,sentAt:null}});
  revalidatePath("/admin/staff");
  revalidatePath("/admin");
}

const expired="This invitation is invalid, expired or already used. Sign in or contact support@statworkforce.com for help.";
export async function activateStaff(_:Outcome,form:FormData):Promise<Outcome>{
  const token=value(form,"token");
  if(!/^[a-zA-Z0-9_-]{43}$/.test(token))return {error:expired};
  const tokenHash=digest(token);
  const record=await prisma.staffEnrollment.findUnique({where:{tokenHash}});
  if(!record?.expiresAt || record.expiresAt<=new Date())return {error:expired};
  const email=value(form,"email").toLowerCase();
  if(email!==record.email)return {error:"Use the email address that received this invitation."};
  let passwordHash=record.passwordHash;
  if(passwordHash){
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
      const claim=await tx.staffEnrollment.deleteMany({where:{id:record.id,tokenHash,expiresAt:{gt:new Date()}}});
      if(!claim.count)return null;
      const {firstName,lastName,nurseType,specialty}=record;
      if(record.preference) await tx.staffingInquiry.create({data:{
        type:"NURSE",name:firstName+" "+lastName,email,
        details:[nurseType,specialty,record.preference].join(" · "),message:"Staff account activated. "+(record.notes??"")
      }});
      return tx.user.create({data:{
        email,firstName,lastName,nurseType,specialties:[specialty],passwordHash:hash,passwordChangedAt:new Date(),
        badgeNumber:"SW-S-"+randomBytes(8).toString("hex").toUpperCase(),accountType:"WORKER",
        hospital:{connectOrCreate:{where:{id:staffId},create:{id:staffId,name:"Stat Workforce staff"}}},
      },select:{id:true,passwordChangedAt:true}});
    });
  }catch{return {error:"Couldn’t activate this account. Try signing in or contact Stat Workforce."};}
  if(!user)return {error:expired};
  await createSession(user.id,"WORKER",user.passwordChangedAt);
  revalidatePath("/admin/staff");
  revalidatePath("/admin");
  redirect("/worker");
}
