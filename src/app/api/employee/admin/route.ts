import {contracts,scheduleContract} from "@/lib/data/contracts";
import {expireOffers} from "@/lib/data/expire-offers";
import {deadlineList,deadlineSelect} from "@/lib/staff-deadlines";
import {checklist} from "@/lib/credential-tracker";
import { responseWindow } from "@/lib/staff-openings";
import { applyCheck } from "@/lib/data/checks";
import { catalog,categoryOf,checkName } from "@/lib/check-catalog";
import { localDate } from "@/lib/agency";
import { timecards } from "@/lib/data/agency-clock";
import { z } from "zod";
import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { mobileOwner, ownerInterestPushEnabled } from "@/lib/mobile-owner";
import { fit,roster,shift,team } from "@/lib/agency";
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
  await expireOffers(now);
  const [staff,rows,alerts,deadlines]=await Promise.all([
    roster(false),
    prisma.agencyRequest.findMany({
      where:{closedAt:null,AND:responseWindow(now),client:{isDemo:false,archivedAt:null,status:{not:"INACTIVE"}}},
      include:{client:{select:{facilityName:true,city:true,clearanceKeys:true}},responses:{include:{notices:true,worker:{select:{firstName:true,lastName:true}}}}},
      orderBy:{startsAt:"asc"}
    }),
    prisma.notification.findMany({where:{userId:u.id,type:"GENERAL"},orderBy:{sentAt:"desc"},take:75,select:{id:true,title:true,body:true,sentAt:true,payload:true}}),
    prisma.user.findMany({where:team(false),select:{id:true,deadlines:deadlineSelect}})
  ]);
  const dates=new Map(deadlines.map(w=>[w.id,w.deadlines]));
  const workers=staff.map(w=>({tasks:deadlineList(checklist(w,now).rows,w.assessments,dates.get(w.id)??[]).items,id:w.id,name:w.firstName+" "+w.lastName,phone:w.phone,role:w.nurseType,specialties:w.specialties,hours:w.availability.map(shift),checks:w.agencyChecks.filter(c=>[1,2].includes(categoryOf(c.key))).map(c=>({
    id:c.id,name:checkName(c),key:c.key,version:c.updatedAt,completed:c.completedOn,expires:c.expires,facility:!!c.facilityId
  }))}));
  const requests=rows.map(r=>({
    confirmedNames:r.responses.filter(a=>a.acceptedAt&&a.matchedAt&&!a.declinedAt).map(a=>a.worker.firstName+" "+a.worker.lastName),id:r.id,version:requestVersion(r),facility:r.client.facilityName,city:r.client.city,unit:r.contractId?"Travel shift · "+r.unit:r.unit,
    role:r.nurseType,specialty:r.specialty,when:shift(r),weeks:r.weeks,weeklyHours:r.weeklyHours,
    notes:[...r.responses.filter(a=>a.interestedAt&&!a.matchedAt&&!a.declinedAt).flatMap(a=>{
      const w=staff.find(w=>w.id===a.workerId);
      return w?[w.firstName+" "+w.lastName+(r.weeks?" expressed interest":" volunteered")+(fit(w,r,true)?"":" · Review eligibility")]:[];
    }),r.notes].filter(Boolean).join("\n")||null,listing:r.agencyListing,reviewed:!!r.reviewedAt,quantity:r.quantity,
    remaining:r.quantity-r.responses.filter(a=>a.matchedAt).length,
    started:r.startsAt<=now,shiftNotes:r.notes,
    volunteers:r.weeks?[]:r.responses.filter(a=>a.interestedAt&&!a.matchedAt&&!a.declinedAt).map(a=>({
      worker:a.workerId,name:a.worker.firstName+" "+a.worker.lastName
    })),
    candidates:staff.flatMap(w=>{
      const a=r.responses.find(x=>x.workerId===w.id);
      if(!a?.matchedAt&&(r.contractId||!fit(w,r,true)))return [];
      return [{worker:w.id,available:fit(w,r,!r.weeks&&!!a?.interestedAt),interested:!!a?.interestedAt,
        clearance:clearanceSummary(w,r,now),declined:!!a?.declinedAt,offer:a?.matchedAt??null,accepted:a?.acceptedAt??null,
        retry:a?.notices.some(m=>!m.sentAt&&!m.nextAttemptAt)??false}];
    }).sort((a,b)=>Number(!!b.offer)-Number(!!a.offer)||Number(b.interested)-Number(a.interested)||Number(b.available)-Number(a.available))
  }));
  return json({contracts:await contracts(),workers,requests,alerts,today:localDate(now),options:{...catalog[1],...catalog[2]},cards:await timecards(),push:ownerInterestPushEnabled()||process.env.EXPO_PUSH_ENABLED==="true"});
}
const command=z.strictObject({id:z.string().min(1).max(100),version:z.string().length(64),action:z.enum(["review","match","release","retry","confirm"]),
  worker:z.string().max(100).optional(),confirmed:z.literal("yes").optional(),offer:z.iso.datetime().optional(),accepted:z.iso.datetime().optional(),coordinated:z.literal("yes").optional()});
export async function POST(req:Request){
  const owner=await mobileOwner();
  if(!owner)return json({error:"Sign in as agency owner."},401);
  const body=await req.json().catch(()=>null);
  if(body?.action==="schedule"){
    const result=await scheduleContract(body);
    if(result.message)after(async()=>{await Promise.allSettled([dispatchShiftNotices(),processEmployeePushes()]);});
    return json(result,result.error?409:200);
  }
  if(body?.action==="check"){
    const input=z.strictObject({action:z.literal("check"),worker:z.string().min(1),key:z.string(),id:z.string().optional(),version:z.iso.datetime().optional(),date:z.iso.date().optional(),renew:z.iso.date().optional()}).safeParse(body);
    if(!input.success||![1,2].includes(categoryOf(input.data.key)))return json({error:"Check item and dates."},400);
    const {worker,key,id,version,date,renew}=input.data;
    const form=new FormData();
    form.set("worker",worker);
    if(id&&version&&date){
      if(!await prisma.agencyCheck.findFirst({where:{workerId:worker,id,key,active:true}}))return json({error:"Item changed."},409);
      form.set("action","complete");form.set("id",id);form.set("version",version);form.set("date",date);form.set("renew",renew??"");
    }else if(!id&&!version&&!date&&!renew){
      form.set("action","assign");form.set("category",String(categoryOf(key)));form.append("check",key);
    }else return json({error:"Check item and dates."},400);
    const message=await applyCheck(owner,form);
    if(message!=="Checklist updated.")return json({error:message},409);
    for(const path of ["/admin","/admin/staff","/admin/staff/"+worker,"/worker","/worker/credentials"])revalidatePath(path);
    return json({message});
  }
  const parsed=command.safeParse(body);
  if(!parsed.success)return json({error:"Check the request details."},400);
  const form=new FormData();
  for(const [key,v] of Object.entries(parsed.data))form.set(key,v);
  try{
    const message=await prisma.$transaction(tx=>changeRequest(tx,form),{isolationLevel:"Serializable"});
    for(const path of ["/admin","/admin/staff","/hospital","/worker","/jobs"])revalidatePath(path);
    if(message.startsWith("Volunteer confirmed.")||message.startsWith("Match removed."))after(dispatchShiftNotices);
    if(message.startsWith("Match saved.")||message==="Email retry queued.")after(async()=>{await Promise.allSettled([dispatchShiftNotices(),processEmployeePushes()]);});
    return (message.startsWith("Request changed")||(body.action==="confirm"&&!message.startsWith("Volunteer confirmed.")))?json({error:message},409):json({message});
  }catch(e){
    if(e instanceof Error&&"code" in e&&["P2034","P2002"].includes(String(e.code)))return json({error:"Shift changed. Refresh and review."},409);
    throw e;
  }
}
export const OPTIONS=corsOptionsResponse;
