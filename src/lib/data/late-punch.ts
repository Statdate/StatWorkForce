import {alertOwner} from "../mobile-owner";
import "server-only";
import {revalidatePath} from "next/cache";
import {value,team} from "@/lib/agency";

import {prisma} from "@/lib/prisma";
import type {Prisma} from "@/generated/prisma/client";
import {parsePacificTime} from "@/lib/shift-time";
import {keys,timeline,valid,correctionWarning,type Times} from "@/lib/time-sheet";

function refresh(){
  for(const path of ["/worker","/worker/timecards","/admin","/admin/timecards"])revalidatePath(path);
}

async function check(tx:Prisma.TransactionClient,workerId:string,requestId:string,times:Times & {submittedAt?:Date},verified=false){
  await tx.$queryRaw`SELECT id FROM "User" WHERE id=${workerId} FOR UPDATE`;
  const now=new Date();
  const rows=await tx.agencyResponse.findMany({
    where:{workerId,OR:[{requestId},{punches:{some:{}}},{corrections:{some:{approved:true}}}]},
    include:{punches:true,corrections:true,request:{include:{client:{select:{isDemo:true}}}}}
  });
  const row=rows.find(r=>r.requestId===requestId);
  if(!row||!row.acceptedAt||!row.matchedAt||row.declinedAt||row.request.client.isDemo||row.request.startsAt>now)
    return "Select a confirmed shift that has started.";
  const submitted=times.submittedAt;
  if(submitted&&row.punches.some(p=>p.recordedAt>submitted&&
    ((p.kind==="IN"&&times.clockIn)||(p.kind==="OUT"&&times.clockOut))))
    return "A new clock punch was recorded after submission. Decline this request and ask the employee to review it.";
  const events=timeline(row.punches,[...row.corrections,{...times,approved:true}]);
  if(!events.length||events[0].kind!=="IN")return "Clock in must come first. Check the dates, especially for overnight shifts.";
  if(!valid(events))return "Check that lunch falls between clock in and clock out, with lunch out before lunch in. Leave recorded lunches blank.";
  const start=events[0].recordedAt, last=events.at(-1)!;
  if(last.recordedAt>now)return "A late punch cannot be in the future.";
  const end=last.kind==="OUT"?last.recordedAt:now;
  if(start>=row.request.endsAt||end<=row.request.startsAt)return "The time worked must overlap the selected shift.";
  const warning=correctionWarning(events,row.request);
  if(submitted&&warning&&!verified)return warning;
  for(const other of rows){
    if(other===row)continue;
    const log=timeline(other.punches,other.corrections);
    if(!log.length)continue;
    const stop=log.at(-1)!;
    if(log[0].recordedAt<end&&(stop.kind!=="OUT"||stop.recordedAt>start))return "These hours overlap another timecard. Review your punches or contact Stat Workforce.";
  }
  return null;
}

export async function submitLateFor(workerId:string,requestId:string,form:FormData){

  if(typeof requestId!=="string"||!requestId)return {error:"Choose a shift."};
  const reason=value(form,"reason");
  if(!reason||reason.length>600)return {error:"Explain the missed punch in 1–600 characters."};
  const times:Times={clockIn:null,mealStart:null,mealEnd:null,clockOut:null};
  for(const k of keys){
    const raw=value(form,k);
    if(!raw)continue;
    times[k]=parsePacificTime(raw);
    if(!times[k])return {error:"Choose a valid Pacific date and time. Contact the agency for ambiguous daylight saving hours."};
  }
  if(!keys.some(k=>times[k]))return {error:"Enter at least one corrected or missing time."};
  const error=await prisma.$transaction(async tx=>{
    const issue=await check(tx,workerId,requestId,times);
    if(issue)return issue;
    const result=await tx.latePunch.createMany({data:[{workerId,requestId,reason,...times}],skipDuplicates:true});
    if(result.count)await alertOwner(tx,"Timecard correction submitted","Review the employee’s proposed punches.",requestId);
    return result.count?null:"A request for this shift is already pending.";
  });
  if(error)return {error};
  refresh();
  return;
}

export async function reviewLateFor(owner:{id:string},id:string,approve:boolean,verified=false){

  if(typeof id!=="string"||!id||typeof approve!=="boolean")return {error:"Invalid decision."};
  const error=await prisma.$transaction(async tx=>{
    const row=await tx.latePunch.findFirst({where:{id,approved:null,assignment:{worker:team(false)}}});
    if(!row)return "This request has already changed.";
    if(approve){
      const issue=await check(tx,row.workerId,row.requestId,row,verified===true);
      if(issue)return issue;
    }
    const result=await tx.latePunch.updateMany({where:{id,approved:null},data:{approved:approve,reviewedAt:new Date(),reviewedBy:owner.id}});
    if(result.count)await tx.notification.create({data:{userId:row.workerId,type:"GENERAL",title:approve?"Timecard correction approved":"Timecard correction declined",payload:{requestId:row.requestId}}});
    return result.count?null:"Already reviewed.";
  });
  refresh();
  if(error)return {error};
}
