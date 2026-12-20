import type { AgencyRequest,Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { team } from "@/lib/agency-scope";

async function queue(tx:Prisma.TransactionClient,workerId:string,job:Pick<AgencyRequest,"id"|"weeks">,event:string){
  const inserted=await tx.employeePush.createMany({data:[{workerId,requestId:job.id,event}],skipDuplicates:true});
  if(inserted.count){
    const offer=event.startsWith("offer:");
    await tx.notification.create({data:{userId:workerId,type:"GENERAL",title:offer?"New assignment offer":job.weeks?"New travel contract":"New registry shift",body:"Open Stat Workforce to review the details.",payload:{requestId:job.id}}});
  }
}
export async function queueEmployeeOpening(tx:Prisma.TransactionClient,job:AgencyRequest){
  if(!job.agencyListing&&job.weeks)return;
  if(!job.agencyListing&&!await tx.agencyHospital.findFirst({where:{id:job.clientId,portalHospitalId:{not:null},isDemo:false,archivedAt:null,status:{not:"INACTIVE"}},select:{id:true}}))return;
  const workers=await tx.user.findMany({where:{...team(false),nurseType:job.nurseType,specialties:{has:job.specialty},...(job.weeks?{pushTravel:true}:{pushRegistry:true})},select:{id:true}});
  for(const w of workers)await queue(tx,w.id,job,"opening");
}
export async function queueEmployeeOffer(tx:Prisma.TransactionClient,workerId:string,job:AgencyRequest,version:Date){
  await queue(tx,workerId,job,"offer:"+version.toISOString());
}
const pushUrl="https://exp.host/--/api/v2/push/send";
async function send(id:string,sendRequest:typeof fetch){
  const now=new Date();
  if(!(await prisma.employeePush.updateMany({where:{id,acceptedAt:null,nextAttemptAt:{lte:now}},data:{attempts:{increment:1},nextAttemptAt:new Date(+now+300000)}})).count)return;
  const row=await prisma.employeePush.findUnique({where:{id},include:{worker:{select:{id:true,hospitalId:true,accountType:true,isActive:true,nurseType:true,specialties:true,expoPushToken:true,pushRegistry:true,pushTravel:true}},request:{include:{client:{select:{portalHospitalId:true,isDemo:true,archivedAt:true,status:true}},responses:{select:{workerId:true,matchedAt:true,acceptedAt:true,declinedAt:true}}}}}});
  if(!row)return;
  const {worker:w,request:j,attempts,event}=row;const mine=j.responses.find(r=>r.workerId===w.id);
  const offer=event.startsWith("offer:");
  const valid=w.hospitalId===team(false).hospitalId&&w.accountType==="WORKER"&&w.isActive&&!j.closedAt&&j.startsAt>now&&!j.client.isDemo&&!j.client.archivedAt&&j.client.status!=="INACTIVE"&&
    (offer?!!mine?.matchedAt&&event==="offer:"+mine.matchedAt.toISOString()&&!mine.acceptedAt&&!mine.declinedAt:
      (j.agencyListing?["APPROVED","ACTIVE_CLIENT"].includes(j.client.status):!j.weeks&&!!j.client.portalHospitalId)&&w.nurseType===j.nurseType&&w.specialties.includes(j.specialty)&&(j.weeks?w.pushTravel:w.pushRegistry)&&!mine&&j.responses.filter(r=>r.matchedAt).length<j.quantity);
  if(!valid||!w.expoPushToken||attempts>4){await prisma.employeePush.updateMany({where:{id,attempts},data:{nextAttemptAt:null}});return;}
  let accepted=false,permanent=false;
  try{
    const res=await sendRequest(pushUrl,{method:"POST",headers:{"Content-Type":"application/json",Accept:"application/json",...(process.env.EXPO_ACCESS_TOKEN?{Authorization:"Bearer "+process.env.EXPO_ACCESS_TOKEN}:{})},signal:AbortSignal.timeout(10000),
      body:JSON.stringify({to:w.expoPushToken,title:offer?"New assignment offer":j.weeks?"New travel contract":"New registry shift",body:"Open Stat Workforce to review.",sound:"default",channelId:"jobs",data:{requestId:j.id}})});
    const ticket=(await res.json()).data;
    accepted=res.ok&&ticket?.status==="ok";
    permanent=ticket?.details?.error==="DeviceNotRegistered";
    if(permanent)await prisma.user.updateMany({where:{id:w.id,expoPushToken:w.expoPushToken},data:{expoPushToken:null}});
  }catch{/* lease and retry below */}
  await prisma.employeePush.updateMany({where:{id,attempts},data:{acceptedAt:accepted?new Date():null,nextAttemptAt:accepted||permanent||attempts>=4?null:new Date(Date.now()+[60000,300000,900000][attempts-1])}});
}
export async function processEmployeePushes(sendRequest:typeof fetch=fetch){
  if(sendRequest===fetch&&process.env.EXPO_PUSH_ENABLED!=="true")return;
  const due=await prisma.employeePush.findMany({where:{acceptedAt:null,nextAttemptAt:{lte:new Date()}},select:{id:true},orderBy:{nextAttemptAt:"asc"},take:40});
  for(let i=0;i<due.length;i+=5)await Promise.all(due.slice(i,i+5).map(x=>send(x.id,sendRequest)));
}
