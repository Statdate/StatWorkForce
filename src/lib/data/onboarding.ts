import type {Prisma} from "@/generated/prisma/client";
import {evaluate,personFields,orderFields,type Command} from "../onboarding";
import {team} from "../agency-scope";
import {shift} from "../shift-time";

type Tx=Prisma.TransactionClient;
const active=(now:Date)=>({closedAt:null,endsAt:{gt:now},client:{isDemo:false,archivedAt:null,status:{not:"INACTIVE" as const}}});
const history=(workerId:string,scope:string)=>({where:{workerId,scope:{in:["",scope]}},orderBy:{id:"desc" as const}});
export async function released(tx:Tx,workerId:string,id:string,now:Date){
  const order=await tx.agencyRequest.findFirst({where:{id,...active(now)},select:orderFields});
  if(!order)return false;
  const p=await tx.user.findFirst({where:{id:workerId,...team(false)},select:personFields});
  if(!p)return false;
  return evaluate(p,await tx.onboardingEvent.findMany(history(workerId,id)),order,now,false).eligible;
}

export class ReviewError extends Error {}
export async function onboardingForUser(tx:Tx,actor:{id:string;admin:boolean},workerId:string,scope:string,command?:Command){
  if(!actor.admin&&workerId!==actor.id)throw new ReviewError("Staff record unavailable.");
  if(command)await tx.$queryRaw`SELECT id FROM "User" WHERE id=${workerId} FOR UPDATE`;
  const now=new Date();
  const p=await tx.user.findFirst({where:{id:workerId,...team(false)},select:personFields});
  if(!p)throw new ReviewError("Staff record unavailable.");
  const orders=await tx.agencyRequest.findMany({where:{...active(now),nurseType:p.nurseType,specialty:{in:p.specialties},
    ...(!actor.admin?{responses:{some:{workerId,declinedAt:null,OR:[{interestedAt:{not:null}},{matchedAt:{not:null}}]}}}:{})},
    select:orderFields,orderBy:{startsAt:"asc"}});
  const order=orders.find(o=>o.id===scope)??null;
  if(scope&&!order)throw new ReviewError("Assignment unavailable. Return to general onboarding.");
  const events=await tx.onboardingEvent.findMany(history(workerId,scope));
  let view=evaluate(p,events,order,now,actor.admin);
  if(command){
    if(command.version!==view.version)throw new ReviewError("Records changed. Refresh before reviewing again.");
    const step=view.stages.find(s=>s.key===command.step);
    const action=step?.actions.find(a=>a.id===command.action);
    const date=actor.admin&&command.action==="date";
    if(!step||(!action&&!date)||(!order&&["site","release"].includes(step.key)))throw new ReviewError("This step is not available.");
    const event=await tx.onboardingEvent.create({data:{workerId,scope:step.scope,actorId:actor.id,step:step.key,
      action:command.action,reference:action?.reference,due:date?command.due||null:null}});
    events.unshift(event);
    view=evaluate(p,events,order,now,actor.admin);
  }
  return {admin:actor.admin,version:view.version,eligible:view.eligible,
    orders:orders.map(o=>({id:o.id,label:o.client.facilityName+" · "+o.unit+" · "+shift(o)})),
    stages:view.stages.map(s=>({...s,actions:s.actions.map(({id,label})=>({id,label})),
      dateAllowed:actor.admin&&(!!scope||!["site","release"].includes(s.key))&&!s.done,
      info:!actor.admin&&!order&&s.key==="site"?"Select a shift you volunteered for or an offer to see site clearance.":s.info})),
    history:events.slice(0,12).map(e=>({step:view.stages.find(s=>s.key===e.step)?.title??e.step,
      action:e.action,at:e.createdAt.toISOString(),by:e.actorId===workerId?"Employee":"Agency"}))};
}
export type OnboardingView=Awaited<ReturnType<typeof onboardingForUser>>;
