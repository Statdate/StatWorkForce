import { prisma } from "./prisma";
import { team } from "./agency-scope";
import { checklist, daysLeft, milestone } from "./credential-tracker";
import { checkSelect, license } from "./check-catalog";
import { brandedEmail, reminderMessage } from "./email-layout";
import { day, localDate } from "./shift-time";

type Send=(email:string,subject:string,text:string,html:string)=>Promise<string>;
type Ticket={workerId:string;item:string;window:string};
export async function claim(key:Ticket,now:Date) {
  const inserted=await prisma.checklistMail.createMany({data:[{...key,attempted:now}],skipDuplicates:true});
  if(inserted.count) return true;
  const retry=await prisma.checklistMail.updateMany({
    where:{...key,accepted:null,attempts:{lt:3},attempted:{lt:new Date(+now-3600000)}},
    data:{attempted:now,attempts:{increment:1}},
  });
  return retry.count===1;
}

export async function remindItem(workerId:string,item:string,send:Send,now=new Date()) {
  const staff=await prisma.user.findFirst({where:{id:workerId,...team(false)},select:{
    email:true,credentialChecklist:true,nurseType:true,specialties:true,
    agencyChecks:{where:{active:true},select:checkSelect},
    credentials:{where:{deletedAt:null},select:{id:true,type:true,customName:true,reviewStatus:true,fileName:true,expirationDate:true}},
  }});
  if(!staff?.email || !/^[^@\s,;<>]+@[^@\s,;<>]+$/.test(staff.email)) return "An active staff email is required.";
  const row=checklist(staff,now).rows.find(r=>(r.check?.id??r.record?.id??r.key)===item);
  if(!row||row.tone!=="red") return "This item no longer needs a reminder.";
  const key={workerId,item,window:"manual:"+localDate(now)};
  if(!await claim(key,now)) return "Already sent or in progress today.";
  const subject="A checklist item needs attention";
  const action=row.check?"Open your private portal and look under “Requested by Stat Workforce.” Contact the agency for next steps.":
    license(row.key)?"Please update your nursing license information in the portal. No upload is required.":
    "Please update "+(row.key==="OTHER"?"the outstanding credential":row.name)+" in your private portal.";
  const text=[action,"https://statworkforce.com/worker/credentials","Please don’t email documents, test results or identification numbers."].join("\n\n");
  const result=await send(staff.email,subject,text,brandedEmail(subject,text)).catch(()=>"unsent");
  if(result!=="accepted"){
    await prisma.checklistMail.deleteMany({where:{...key,accepted:null,attempted:now}});
    return "Email wasn’t accepted. Please try again.";
  }
  await prisma.checklistMail.updateMany({where:{...key,attempted:now},data:{accepted:now}});
  return "Reminder sent.";
}

// Track renewals for agency checks without putting health or screening details in email.
export async function checkRenewals(send:Send,now:Date) {
  const where={active:true,worker:team(false),completedOn:{not:null},expires:{lte:new Date(Date.parse(localDate(now))+60*day)}};
  const checks=await prisma.agencyCheck.findMany({where,select:{id:true,workerId:true,expires:true,worker:{select:{email:true}}}});
  const groups=new Map<string,{ticket:Ticket;expires:Date;email:string}[]>();
  for(const c of checks) {
    if(!c.expires)continue;
    const stage=milestone(daysLeft(c.expires,now));
    if(stage===undefined) continue;
    for(const owner of [false,true]) {
      const email=owner?"anthony@statworkforce.com":c.worker.email;
      if(!email||!/^[^@\s,;<>]+@[^@\s,;<>]+$/.test(email))continue;
      const group=owner?"summary":"worker:"+c.workerId;
      const ticket={workerId:c.workerId,item:c.id,window:(owner?"admin":"staff")+":"+c.expires.toISOString()+":"+stage};
      if(!await claim(ticket,now))continue;
      if(!groups.has(group))groups.set(group,[]);
      groups.get(group)!.push({ticket,expires:c.expires,email});
    }
  }
  for(const [group,batch] of groups) {
    const owner=group==="summary";
    const current=await prisma.agencyCheck.findMany({where:{...where,id:{in:batch.map(b=>b.ticket.item)}},select:{id:true,workerId:true,expires:true,worker:{select:{email:true}}}});
    const valid=batch.filter(b=>current.some(c=>c.id===b.ticket.item && c.workerId===b.ticket.workerId && c.expires && +c.expires===+b.expires && (owner||c.worker.email===b.email)));
    if(!valid.length)continue;
    const msg=reminderMessage(valid.map(({expires})=>{
      const left=daysLeft(expires,now);
      return {label:"Agency check",detail:(left<0?"Expired":"Due")+" · "+expires.toLocaleDateString("en-US",{timeZone:"UTC",dateStyle:"medium"}),urgent:left<=1};
    }),owner);
    const outcome=await send(valid[0].email,msg.subject,msg.text,msg.html).catch(()=>"unsent");
    if(outcome==="accepted")await prisma.checklistMail.updateMany({where:{OR:valid.map(b=>b.ticket),attempted:now},data:{accepted:now}});
  }
}
