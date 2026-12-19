import { z } from "zod";
import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { mobileOwner } from "@/lib/mobile-owner";
import { fit,roster,shift } from "@/lib/agency";
import { clearanceSummary } from "@/lib/credential-tracker";
import { changeRequest,requestVersion } from "@/lib/data/manage-request";
import { dispatchShiftNotices } from "@/lib/staff-mail";
import { processEmployeePushes } from "@/lib/employee-push";
import { prisma } from "@/lib/prisma";
import { corsJson,corsOptionsResponse } from "@/lib/cors";

const json=(data:unknown,status=200)=>corsJson(data,{status,headers:{"Cache-Control":"no-store"}});
export async function GET(){
  const u=await mobileOwner();
  if(!u)return json({error:"Sign in as agency owner."},401);
  const now=new Date();
  const [staff,rows,alerts]=await Promise.all([
    roster(false),
    prisma.agencyRequest.findMany({
      where:{closedAt:null,startsAt:{gt:now},client:{isDemo:false,archivedAt:null,status:{not:"INACTIVE"}}},
      include:{client:{select:{facilityName:true,city:true,clearanceKeys:true}},responses:{include:{notices:true}}},
      orderBy:{startsAt:"asc"}
    }),
    prisma.notification.findMany({where:{userId:u.id,type:"GENERAL"},orderBy:{sentAt:"desc"},take:75,select:{id:true,title:true,body:true,sentAt:true,payload:true}})
  ]);
  const workers=staff.map(w=>({id:w.id,name:w.firstName+" "+w.lastName,phone:w.phone,role:w.nurseType,specialties:w.specialties,hours:w.availability.map(shift)}));
  const requests=rows.map(r=>({
    id:r.id,version:requestVersion(r),facility:r.client.facilityName,city:r.client.city,unit:r.unit,
    role:r.nurseType,specialty:r.specialty,when:shift(r),weeks:r.weeks,weeklyHours:r.weeklyHours,
    notes:r.notes,listing:r.agencyListing,reviewed:!!r.reviewedAt,quantity:r.quantity,
    remaining:r.quantity-r.responses.filter(a=>a.matchedAt).length,
    candidates:staff.flatMap(w=>{
      const a=r.responses.find(x=>x.workerId===w.id);
      if(!a?.matchedAt&&!fit(w,r,true))return [];
      return [{worker:w.id,available:fit(w,r,!!(r.agencyListing&&a?.interestedAt)),interested:!!a?.interestedAt,
        clearance:clearanceSummary(w,r,now),declined:!!a?.declinedAt,offer:a?.matchedAt??null,accepted:a?.acceptedAt??null,
        retry:a?.notices.some(m=>!m.sentAt&&!m.nextAttemptAt)??false}];
    }).sort((a,b)=>Number(!!b.offer)-Number(!!a.offer)||Number(b.available)-Number(a.available))
  }));
  return json({workers,requests,alerts,push:process.env.EXPO_PUSH_ENABLED==="true"});
}
const command=z.strictObject({id:z.string().min(1).max(100),version:z.string().length(64),action:z.enum(["review","match","release","retry"]),
  worker:z.string().max(100).optional(),confirmed:z.literal("yes").optional(),offer:z.iso.datetime().optional(),accepted:z.iso.datetime().optional(),coordinated:z.literal("yes").optional()});
export async function POST(req:Request){
  if(!await mobileOwner())return json({error:"Sign in as agency owner."},401);
  const parsed=command.safeParse(await req.json().catch(()=>null));
  if(!parsed.success)return json({error:"Check the request details."},400);
  const form=new FormData();
  for(const [key,v] of Object.entries(parsed.data))form.set(key,v);
  try{
    const message=await prisma.$transaction(tx=>changeRequest(tx,form),{isolationLevel:"Serializable"});
    for(const path of ["/admin","/admin/staff","/hospital","/worker","/jobs"])revalidatePath(path);
    if(message.startsWith("Match saved.")||message==="Email retry queued.")after(async()=>{await Promise.allSettled([dispatchShiftNotices(),processEmployeePushes()]);});
    return message.startsWith("Request changed")?json({error:message},409):json({message});
  }catch(e){
    if(e instanceof Error&&"code" in e&&["P2034","P2002"].includes(String(e.code)))return json({error:"Shift changed. Refresh and review."},409);
    throw e;
  }
}
export const OPTIONS=corsOptionsResponse;
