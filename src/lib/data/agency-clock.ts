import "server-only";
import { prisma } from "@/lib/prisma";
import { team,shift } from "@/lib/agency";
import { next,timeline,worked,monday,added,stamp,correctionWarning } from "../time-sheet";
import { z } from "zod";

const command=z.strictObject({requestId:z.string().min(1).max(100),sequence:z.number().int().positive(),kind:z.enum(["IN","MEAL_START","MEAL_END","OUT"])});
const punches={orderBy:{sequence:"asc"},select:{sequence:true,recordedAt:true,kind:true}} as const;
const label:Record<string,string>={IN:"Clock in",MEAL_START:"Start lunch",MEAL_END:"End lunch",OUT:"Clock out"};
const corrections={orderBy:{submittedAt:"desc"}} as const;
export async function sheetRows(workerId?:string){
  const now=new Date();
  const rows=await prisma.agencyResponse.findMany({
    where:{workerId,OR:[{corrections:{some:{}}},{punches:{some:{}}},{acceptedAt:{not:null},matchedAt:{not:null},declinedAt:null,
      request:{closedAt:null,client:{isDemo:false,archivedAt:null,status:{not:"INACTIVE"}},startsAt:{lte:now}}}]},
    select:{requestId:true,workerId:true,worker:{select:{firstName:true,lastName:true}},punches,corrections,
      request:{select:{clientId:true,unit:true,startsAt:true,endsAt:true,client:{select:{facilityName:true}}}}},
    orderBy:{request:{startsAt:"desc"}}
  });
  return rows.map(r=>{
    const events=timeline(r.punches,r.corrections);
    const last=events.at(-1)?.kind;
    const state=last==="OUT"?"Completed":last==="MEAL_START"?"At lunch":last?"Clocked in":r.request.endsAt>now?"Scheduled":"No punches";
    return {events,ms:worked(events),week:monday(r.request.startsAt),scheduled:r.request.startsAt,
      clientId:r.request.clientId,corrections:r.corrections.map(c=>({...c,warning:c.approved===null?correctionWarning(timeline(r.punches,[...r.corrections,{...c,approved:true}]),r.request):""})),card:{requestId:r.requestId,workerId:r.workerId,name:r.worker.firstName+" "+r.worker.lastName,
      facility:r.request.client.facilityName,unit:r.request.unit,when:shift(r.request),state,
      actions:workerId&&state!=="No punches"?next(last).map(kind=>({kind,label:label[kind]})):[],
      punches:events.map(p=>({late:p.late,originalTime:p.originalTime?stamp(p.originalTime):null,label:label[p.kind],time:p.recordedAt.toLocaleString("en-US",{timeZone:"America/Los_Angeles",timeZoneName:"short",hourCycle:"h23"})}))}};
  }).sort((a,b)=>Number(["Completed","No punches"].includes(a.card.state))-Number(["Completed","No punches"].includes(b.card.state)));
}
export async function timecards(workerId?:string){
  return (await sheetRows(workerId)).map(r=>({...r.card,week:r.week,ms:r.ms,
    corrections:r.corrections.map(c=>({id:c.id,warning:c.warning,reason:c.reason,approved:c.approved,submitted:stamp(c.submittedAt),
      times:added(c).map(p=>label[p.kind]+" · "+stamp(p.recordedAt))}))
  }));
}
export async function punchForUser(workerId:string,input:unknown){
  const parsed=command.safeParse(input);
  if(!parsed.success)return "Invalid time entry.";
  const {requestId,kind,sequence}=parsed.data;
  return prisma.$transaction(async tx=>{
    // Serialize across all assignments for the same person, including concurrent taps on two devices.
    await tx.$queryRaw`SELECT id FROM "User" WHERE id=${workerId} FOR UPDATE`;
    const [{now}]=await tx.$queryRaw<{now:Date}[]>`SELECT clock_timestamp() AS now`;
    const row=await tx.agencyResponse.findFirst({where:{requestId,workerId,worker:team(false)},select:{punches,corrections,matchedAt:true,acceptedAt:true,declinedAt:true,request:{select:{startsAt:true,endsAt:true,closedAt:true,client:{select:{isDemo:true,archivedAt:true,status:true}}}}}});
    if(!row||row.request.client.isDemo)return "Assignment unavailable.";
    const {request:r}=row;
    const events=timeline(row.punches,row.corrections);
    if(sequence!==events.length+1||!next(events.at(-1)?.kind).includes(kind))return "Timecard changed. Review the latest entries.";
    if(kind==="IN"){
      if(!row.acceptedAt||!row.matchedAt||row.declinedAt||r.closedAt||r.client.archivedAt||r.client.status==="INACTIVE"||now<r.startsAt||now>=r.endsAt)return "Clock in during your accepted shift.";
      const open=await tx.agencyResponse.findFirst({where:{workerId,OR:[{punches:{some:{}}},{corrections:{some:{approved:true,clockIn:{not:null}}}}],
        punches:{none:{kind:"OUT"}},corrections:{none:{approved:true,clockOut:{not:null}}}},select:{requestId:true}});
      if(open)return "Another shift is open. Review it or contact the agency.";
    }
    await tx.agencyPunch.create({data:{workerId,requestId,kind,sequence:row.punches.length+1}});
    return null;
  },{isolationLevel:"ReadCommitted"});
}
