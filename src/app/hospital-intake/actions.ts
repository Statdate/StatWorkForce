"use server";
import {createHash,randomBytes} from "node:crypto";
import {revalidatePath} from "next/cache";
import {z} from "zod";
import {requireAgencyAdmin} from "@/lib/dal";
import {prisma} from "@/lib/prisma";
import {sendIntake,mailReady} from "@/lib/staff-mail";
import {groups,required} from "./fields";

const digest=(key:string)=>createHash("sha256").update(key).digest("hex");
const refresh=()=>{revalidatePath("/admin/hospitals");revalidatePath("/admin/inquiries");};
const valid=(key:string)=>({digest:digest(key),submittedAt:null,expiresAt:{gt:new Date()}});

export async function invite(source:string,email:string){
  const admin=await requireAgencyAdmin();
  if(!mailReady())return "Email is unavailable.";
  const [type,id]=source.split(":");
  if(!id||!z.email().safeParse(email).success)return "Check the contact email.";
  const allowed=type==="lead"
    ?await prisma.staffingInquiry.findFirst({where:{id,type:"HOSPITAL",email},select:{id:true}})
    :type==="crm"&&await prisma.agencyHospital.findFirst({where:{id,isDemo:false,archivedAt:null,OR:[{primaryContactEmail:email},{staffingContactEmail:email}]},select:{id:true}});
  if(!allowed)return "Refresh and check the recipient.";
  const key=randomBytes(32).toString("base64url");
  const data={source,recipient:email,sentBy:admin.id,digest:digest(key),sentAt:null,requestedAt:new Date(),expiresAt:new Date(Date.now()+7*86400000)};
  const previous=await prisma.hospitalIntake.findUnique({where:{source}});
  if(previous?.submittedAt)return "A response is already on file.";
  if(previous&&Date.now()-previous.requestedAt.getTime()<60000)return "Wait one minute before resending.";
  const sent=previous?await prisma.hospitalIntake.updateMany({where:{id:previous.id,digest:previous.digest,submittedAt:null,requestedAt:previous.requestedAt},data})
    :await prisma.hospitalIntake.createMany({data:[data],skipDuplicates:true});
  if(!sent.count)return "Refresh to check the latest status.";
  const ok=await sendIntake(email,key).catch(()=>false);
  await prisma.hospitalIntake.updateMany({where:{source,digest:data.digest},data:ok?{sentAt:new Date()}:{digest:null}});
  refresh();
  return ok?"Sent to "+email+".":"Delivery failed. Check the address and retry.";
}

export async function available(key:string){
  return typeof key==="string"&&/^[\w-]{43}$/.test(key)&&!!await prisma.hospitalIntake.findFirst({where:valid(key),select:{id:true}});
}

export async function respond(key:string,data:FormData){
  const expired="This form has expired or was submitted already. Contact support@statworkforce.com for help.";
  if(typeof key!=="string"||!/^[\w-]{43}$/.test(key))return expired;
  const answers:Record<string,string>={};
  for(const [,fields] of groups)for(const [name,label,max,type] of fields){
    const value=String(data.get(name)??"").trim();
    if(!value&&!required.has(name))continue;
    if(!value||value.length>max||(name==="facilityName"&&value.length<2)||(name==="state"&&!/^[A-Za-z]{2}$/.test(value))||
       (type==="email"&&!z.email().safeParse(value).success)||(type==="url"&&!z.url({protocol:/^https?$/}).safeParse(value).success))return "Check the field “"+label+"”.";
    answers[name]=name==="state"?value.toUpperCase():value;
  }
  const result=await prisma.hospitalIntake.updateMany({where:valid(key),data:{answers,submittedAt:new Date(),digest:null}});
  if(!result.count)return expired;
  refresh();
  return "received";
}
