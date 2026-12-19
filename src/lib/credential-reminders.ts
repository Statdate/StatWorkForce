import { checkRenewals } from "./check-mail";
import { prisma } from "./prisma";
import { team } from "./agency-scope";
import { daysLeft, milestone } from "./credential-tracker";
import { reminderMessage, type Deadline } from "./email-layout";
import { CREDENTIAL_TYPE_LABELS } from "./credential-types";
import { localDate,day } from "./shift-time";

type Send=(email:string,subject:string,text:string,html:string)=>Promise<string>;
export async function processCredentialReminders(send:Send, now=new Date()) {
  const where={deletedAt:null,user:team(false),expirationDate:{lt:new Date(Date.parse(localDate(now))+61*day)}};
  const select={id:true,userId:true,type:true,expirationDate:true,user:{select:{email:true}}} as const;
  const records=await prisma.credential.findMany({where,select,orderBy:{expirationDate:"asc"}});
  const groups=new Map<string,typeof records>();
  for(const r of records) {
    if(!groups.has(r.userId)) groups.set(r.userId,[]);
    groups.get(r.userId)!.push(r);
  }
  async function notify(batch:typeof records,owner:boolean) {
    const audience=owner?"agency":"worker";
    const pending=[];
    for(const r of batch) {
      const stage=milestone(daysLeft(r.expirationDate,now));
      if(stage===undefined) continue;
      pending.push({credentialId:r.id,expires:r.expirationDate,stage,audience,retryAt:now});
    }
    if(!pending.length) return;
    await prisma.credentialReminder.createMany({data:pending,skipDuplicates:true});
    const ids:string[]=[];
    const lease=new Date(now.getTime()+3600000);
    for(const item of pending) {
      const claimed=await prisma.credentialReminder.updateMany({
        where:{...item,retryAt:{lte:now},acceptedAt:null,attempts:{lt:3}},
        data:{attempts:{increment:1},retryAt:lease},
      });
      if(claimed.count) ids.push(item.credentialId);
    }
    if(!ids.length) return;
    const fresh=await prisma.credential.findMany({where:{...where,id:{in:ids}},select,orderBy:{expirationDate:"asc"}});
    const valid=fresh.filter(r=>batch.some(b=>b.id===r.id && b.userId===r.userId && +b.expirationDate===+r.expirationDate));
    const email=owner?"anthony@statworkforce.com":valid[0]?.user.email;
    if(!valid.length || !email || !/^[^@\s,;<>]+@[^@\s,;<>]+$/.test(email)) return;
    const items:Deadline[]=[];
    for(const r of valid) {
      const left=daysLeft(r.expirationDate,now);
      const date=r.expirationDate.toLocaleDateString("en-US",{dateStyle:"medium",timeZone:"UTC"});
      const detail=(left<0?"Expired":left===0?"Due today":left===1?"Due tomorrow":"Due in "+left+" days")+" · "+date;
      const entry=owner&&items.find(i=>i.detail===detail);
      if(entry) entry.label=(parseInt(entry.label)+1)+" credentials";
      else items.push({label:owner?"1 credential":r.type==="OTHER"?"Credential":CREDENTIAL_TYPE_LABELS[r.type],detail,urgent:left<=1});
    }
    const {subject,text,html}=reminderMessage(items,owner);
    const result=await send(email,subject,text,html).catch(()=>"unsent");
    if(result==="accepted") await prisma.credentialReminder.updateMany({
      where:{credentialId:{in:valid.map(r=>r.id)},audience,retryAt:lease,acceptedAt:null,OR:pending.map(p=>({credentialId:p.credentialId,stage:p.stage,expires:p.expires}))},
      data:{acceptedAt:now},
    });
    else console.error("Credential reminder not accepted",audience);
  }
  for(const batch of groups.values()) if(batch[0].user.email) await notify(batch,false);
  await notify(records,true);
  await checkRenewals(send,now);
}
