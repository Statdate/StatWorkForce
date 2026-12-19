import { prisma } from "./prisma";
import { team } from "./agency-scope";
import { checklist, daysLeft, milestone } from "./credential-tracker";
import { checkSelect } from "./check-catalog";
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
  return requestItems(workerId,[item],send,now);
}

export async function requestItems(workerId:string,items:string[],send:Send,now=new Date()) {
  const ids=[...new Set(items)].sort();
  if(!ids.length||ids.length>200)return "Choose 1–200 items.";
  const staff=await prisma.user.findFirst({where:{id:workerId,...team(false)},select:{
    email:true,credentialChecklist:true,nurseType:true,specialties:true,
    agencyChecks:{where:{active:true},select:checkSelect},
    credentials:{where:{deletedAt:null},select:{id:true,type:true,customName:true,reviewStatus:true,fileName:true,expirationDate:true}},
  }});
  if(!staff?.email || !/^[^@\s,;<>]+@[^@\s,;<>]+$/.test(staff.email)) return "An active staff email is required.";
  const rows=checklist(staff,now).rows;
  const selected=ids.map(id=>rows.find(r=>(r.check?.id??r.record?.id??r.key)===id));
  if(selected.some(r=>!r||r.tone==="green"||r.record?.reviewStatus==="pending"&&r.tone==="yellow"||r.check?.signedAt))
    return "An item changed or is awaiting review. Refresh and select again.";
  const window="manual:"+localDate(now);
  // Claim the whole selection or roll it back, including overlapping individual sends.
  const busy=new Error("Already sent");
  try {
    await prisma.$transaction(async tx=>{
      for(const item of ids){
        const ticket={workerId,item,window};
        const created=await tx.checklistMail.createMany({data:[{...ticket,attempted:now}],skipDuplicates:true});
        if(created.count)continue;
        const retry=await tx.checklistMail.updateMany({where:{...ticket,accepted:null,attempts:{lt:3},attempted:{lt:new Date(+now-3600000)}},
          data:{attempted:now,attempts:{increment:1}}});
        if(!retry.count)throw busy;
      }
    });
  }catch(error){
    if(error===busy)return "One or more items already sent or in progress today. Refresh before retrying.";
    throw error;
  }
  const where={workerId,window,item:{in:ids},attempted:now,accepted:null};
  const subject=ids.length===1?"A checklist item needs attention":"Your Stat Workforce checklist";
  const text=["Please review "+(ids.length===1?"one requested item":ids.length+" requested items")+" in My credentials. Sign in to see your private checklist, complete assigned forms or update credentials.",
    "https://statworkforce.com/worker/credentials","Please don’t email documents, test results or identification numbers. For help, call (661) 235-3941."].join("\n\n");
  const result=await send(staff.email,subject,text,brandedEmail(subject,text)).catch(()=>"unsent");
  if(result!=="accepted"){
    await prisma.checklistMail.deleteMany({where});
    return "Email wasn’t accepted. Please try again.";
  }
  await prisma.checklistMail.updateMany({where,data:{accepted:now}});
  return ids.length===1?"Reminder sent.":"Checklist sent in one email.";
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
