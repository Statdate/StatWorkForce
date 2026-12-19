import { prisma } from "./prisma";
import { team } from "./agency-scope";
import { claim } from "./check-mail";
import { brandedEmail } from "./email-layout";
import { day,localDate } from "./shift-time";
import { daysLeft,milestone } from "./credential-tracker";
import { specialties } from "./skills";

type Send=(email:string,subject:string,text:string,html:string)=>Promise<string>;
export async function skillMail(send:Send,now:Date,id?:string,manual=false) {
  const where={...(id?{id}:{}),closedAt:null,worker:team(false)};
  const records=await prisma.skillAssessment.findMany({where,select:{id:true,workerId:true,assignedAt:true,submittedAt:true,expires:true,specialty:true,approvedAt:true,worker:{select:{email:true}}}});
  let result="No reminder due.";
  for(const a of records){
    const email=a.worker.email;
    if(!email||!/^[^@\s,;<>]+@[^@\s,;<>]+$/.test(email)){result="No staff email on file.";continue;}
    const elapsed=(Date.parse(localDate(now))-Date.parse(localDate(a.assignedAt)))/day;
    const stage=a.expires?milestone(daysLeft(a.expires,now)):undefined;
    if(a.submittedAt && (!a.approvedAt||stage===undefined))continue;
    const cycle=[28,21,14,7,3,0].find(d=>elapsed>=d)??0;
    const renewal=!!a.submittedAt;
    for(const owner of renewal?[false,true]:[false]){
      if(manual&&owner)continue;
      const window="skills:"+(owner?"admin:":"staff:")+(manual?"manual:"+localDate(now):renewal?"renew:"+stage:"complete:"+cycle);
      const key={workerId:a.workerId,item:a.id,window};
      const last=await prisma.checklistMail.findFirst({where:{workerId:a.workerId,item:a.id,window:{startsWith:owner?"skills:admin:":"skills:staff:"},accepted:{gte:new Date(+now-3600000)}}});
      if(last||!await claim(key,now)){result="Already sent or in progress.";continue;}
      const valid=await prisma.skillAssessment.findFirst({where:{id:a.id,workerId:a.workerId,closedAt:null,submittedAt:a.submittedAt,worker:{...team(false),email}},select:{id:true}});
      if(!valid)continue;
      const subject=renewal?"Skills assessment renewal":cycle===0&&!manual?"New skills checklist":"Your skills checklist is waiting";
      const text=[owner?"A staff self-assessment needs renewal. Review Expiring & tasks.":renewal?
        specialties[a.specialty]+" · Renewal date "+a.expires!.toISOString().slice(0,10)+". Open Skills to renew your self-assessment.":
        "Please complete your "+specialties[a.specialty]+" self-assessment. You can save a section and return later.",
        "https://statworkforce.com"+(owner?"/admin/staff?tab=due":"/worker/skills"),
        "Keep your responses in the private portal."].join("\n\n");
      const sent=await send(owner?"anthony@statworkforce.com":email,subject,text,brandedEmail(subject,text)).catch(()=>"unsent");
      if(sent==="accepted")await prisma.checklistMail.updateMany({where:{...key,attempted:now},data:{accepted:now}});
      result=sent==="accepted"?"Email sent.":"Delivery unconfirmed. Automatic retries are enabled.";
    }
  }
  return result;
}
