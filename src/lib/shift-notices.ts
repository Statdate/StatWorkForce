import {prisma} from "./prisma";
import {shift} from "./shift-time";
import {team} from "./agency-scope";

type Deliver=(email:string,subject:string,text:string)=>Promise<string>;
const site="https://statworkforce.com";

async function sendOne(id:string,deliver:Deliver){
  const now=new Date();
  const claimed=await prisma.shiftNotice.updateMany({
    where:{id,sentAt:null,nextAttemptAt:{lte:now}},
    data:{attempts:{increment:1},nextAttemptAt:new Date(+now+300000)}
  });
  if(!claimed.count)return;
  const row=await prisma.shiftNotice.findUnique({where:{id},include:{response:{include:{
    worker:{select:{firstName:true,lastName:true,email:true,isActive:true,hospitalId:true,accountType:true}},
    request:{include:{client:{select:{isDemo:true,archivedAt:true,status:true,facilityName:true,city:true,staffingContactEmail:true,
      portalHospital:{select:{users:{where:{accountType:"MANAGER",isActive:true,email:{not:null}},select:{email:true},take:2}}}
    }}}}
  }}}});
  if(!row)return;
  const {response,kind,attempts}=row;
  const {worker,request:r}=response;
  const c=r.client;
  const interest=kind==="interest";
  const offer=kind==="offer",confirmed=kind==="confirmation";
  const live=team(false);
  const started=r.startsAt<=now;
  const remaining=started&&!r.weeks&&!r.agencyListing&&!!response.interestedAt&&!offer;
  if(c.isDemo||c.archivedAt||c.status==="INACTIVE"||r.closedAt||r.endsAt<=now||(started&&!remaining)||
    response.declinedAt||(interest ? !response.interestedAt || !!response.matchedAt : !response.matchedAt || offer===!!response.acceptedAt)||
    !worker.isActive||worker.hospitalId!==live.hospitalId||worker.accountType!==live.accountType){
    await prisma.shiftNotice.deleteMany({where:{id}});
    return;
  }
  const users=c.portalHospital?.users;
  const hospitalEmail=c.staffingContactEmail?.trim()||(users?.length===1?users[0].email:null);
  const email=offer||confirmed?worker.email:interest||kind==="admin"?(process.env.AGENCY_ADMIN_EMAIL?.trim()||"anthony@statworkforce.com"):hospitalEmail;
  const label=r.weeks?"travel assignment":"shift";
  const volunteer=!r.weeks&&!r.agencyListing&&!!response.interestedAt&&!!response.acceptedAt;
  const name=(worker.firstName+" "+worker.lastName).replace(/\s+/g," ").trim();
  const headline=interest ? name+(r.weeks?" expressed interest in a travel assignment":" volunteered for a shift")
    : volunteer ? name+" confirmed for the shift" : name+" accepted the "+label;
  const subject=confirmed?"Your shift was confirmed | Stat Workforce":offer?"New "+r.specialty+" "+label+" offer | Stat Workforce":headline+" | Stat Workforce";
  const details=[
    [c.facilityName,c.city].filter(Boolean).join(" · "),
    r.specialty+" "+r.nurseType+" · "+r.unit,
    (r.weeks?"First shift · ":"")+shift(r),
    r.weeks?r.weeks+" weeks · "+r.weeklyHours+" hours per week":""
  ].filter(Boolean).join("\n");
  const text=[
    confirmed?"Hi "+worker.firstName+", your shift is confirmed.":
      offer?"Hi "+worker.firstName+", please review this "+label+" and accept or decline in your staff portal.":headline+".",
    details,
    remaining?"This shift is underway. Coverage is for the remaining hours only.":"",
    interest?"Review the nurse and the request before confirming a match.":
      offer?"Sign in with your staff email. Only you can respond to this offer.":
      r.weeks?"The first shift is confirmed. Check your assignments for additional scheduled dates.":"This shift is confirmed. Contact Stat Workforce for reporting instructions.",
    site+(confirmed&&started?"/worker/timecards?shift="+encodeURIComponent(r.id):offer||confirmed?"/worker?job="+encodeURIComponent(r.id):interest||kind==="admin"?"/admin?edit="+encodeURIComponent(r.id):"/hospital"),
    offer?"Wait for final confirmation from Stat Workforce before reporting.":""
  ].filter(Boolean).join("\n\n");
  const sent=email && await deliver(email,subject,text).catch(()=>"failed")==="accepted";
  await prisma.shiftNotice.updateMany({where:{id,attempts},data:{
    sentAt:sent?new Date():null,
    nextAttemptAt:sent||attempts>=4?null:new Date(Date.now()+[1,5,15][attempts-1]*60000)
  }});
}

export async function processShiftNotices(deliver:Deliver){
  const due=await prisma.shiftNotice.findMany({where:{nextAttemptAt:{lte:new Date()},sentAt:null},
    select:{id:true},orderBy:{nextAttemptAt:"asc"},take:10});
  await Promise.all(due.map(row=>sendOne(row.id,deliver)));
}
