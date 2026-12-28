import "server-only";
import {prisma} from "@/lib/prisma";
import {team,rosterSelect,signupIssue} from "@/lib/agency";
import {shift} from "@/lib/shift-time";
import {contractDates,plannedDates} from "@/lib/contract-calendar";
import {queueEmployeeOffer} from "@/lib/employee-push";
import {z} from "zod";

export async function contracts(){
  const now=new Date();
  const rows=await prisma.agencyResponse.findMany({
    where:{matchedAt:{not:null},acceptedAt:{not:null},declinedAt:null,worker:team(false),
      request:{weeks:{gt:0},closedAt:null,startsAt:{gt:new Date(+now-366*86400000)},client:{isDemo:false,archivedAt:null,status:{not:"INACTIVE"}}}},
    select:{worker:{select:{id:true,firstName:true,lastName:true}},request:{select:{id:true,unit:true,weeks:true,weeklyHours:true,startsAt:true,endsAt:true,client:{select:{facilityName:true}}}}}
  });
  const children=rows.length?await prisma.agencyRequest.findMany({
    where:{contractId:{in:rows.map(r=>r.request.id)},OR:[{closedAt:null},{responses:{some:{declinedAt:{not:null}}}}]},
    select:{id:true,contractId:true,startsAt:true,endsAt:true,responses:{select:{workerId:true,acceptedAt:true,matchedAt:true,declinedAt:true}}},
    orderBy:{startsAt:"asc"}
  }):[];
  return rows.flatMap(({worker:w,request:j})=>{
    const range=contractDates(j.startsAt,j.weeks!);
    if(range.last<contractDates(now,1).start)return [];
    const dates=children.flatMap(c=>{
      const a=c.responses.find(a=>a.workerId===w.id);
      return c.contractId===j.id&&a?[{id:c.id,when:shift(c),status:a.acceptedAt?"Confirmed":a.declinedAt?"Declined":a.matchedAt&&c.startsAt>now?"Pending":"Expired"}]:[];
    });
    return [{id:j.id,worker:w.id,name:w.firstName+" "+w.lastName,facility:j.client.facilityName,unit:j.unit,
      weeks:j.weeks!,hours:j.weeklyHours,first:shift(j),...range,dates}];
  });
}
const schema=z.object({id:z.string().min(1),worker:z.string().min(1),date:z.iso.date(),start:z.string(),end:z.string(),count:z.coerce.number().int().min(1).max(52)});
export async function scheduleContract(input:unknown):Promise<{message:string;error?:never}|{error:string;message?:never}>{
  const parsed=schema.safeParse(input);
  if(!parsed.success)return {error:"Check the date, times and number of shifts."};
  const {id,worker:workerId,date,start,end,count}=parsed.data;
  try{return await prisma.$transaction(async tx=>{
    const now=new Date();
    const parent=await tx.agencyRequest.findFirst({where:{id,weeks:{gt:0},closedAt:null,
      client:{isDemo:false,archivedAt:null,status:{not:"INACTIVE"}},
      responses:{some:{workerId,matchedAt:{not:null},acceptedAt:{not:null},declinedAt:null}}},
      include:{client:{select:{clearanceKeys:true}}}});
    const worker=await tx.user.findFirst({where:{id:workerId,...team(false)},select:rosterSelect(now)});
    if(!parent||!worker?.email)return {error:"Select an active contract with an accepted nurse and email."};
    const slots=plannedDates(parent.startsAt,parent.weeks!,date,start,end,count,now);
    if(!slots)return {error:"Choose future shifts after the first start, within the contract. Check Pacific times and daylight saving changes."};
    for(const slot of slots){
      const issue=signupIssue(worker,{...parent,...slot,id:"new"});
      if(issue)return {error:issue};
    }
    for(const slot of slots){
      const child=await tx.agencyRequest.create({data:{...slot,clientId:parent.clientId,contractId:id,unit:parent.unit,nurseType:parent.nurseType,
        specialty:parent.specialty,quantity:1,reviewedAt:now,responses:{create:{workerId,matchedAt:now}}}});
      await tx.shiftNotice.create({data:{requestId:child.id,workerId,kind:"offer"}});
      await queueEmployeeOffer(tx,workerId,child,now);
    }
    return {message:count+" private shift offer(s) queued. Each date requires nurse acceptance."};
  },{isolationLevel:"Serializable",timeout:20000});}
  catch{return {error:"Could not schedule these dates. Refresh and check for conflicting assignments."};}
}
