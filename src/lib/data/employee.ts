import {expireOffers} from "@/lib/data/expire-offers";
import "server-only";
import { getApiUser } from "@/lib/dal";
import { hospitalShifts, responseWindow } from "@/lib/staff-openings";
import { staffId } from "@/lib/agency-scope";
import { getBearerToken } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { sections, assessmentTitle, levels, declaration, toLegacyMobileRatings, mobileQuestionnaire } from "@/lib/skills";
import { upgradeUnstartedSkills } from "@/lib/data/agency-skills";
import { checkSelect } from "@/lib/check-catalog";
import { checklist } from "@/lib/credential-tracker";

export async function getEmployee(){
  if(!await getBearerToken())return null;
  const u=await getApiUser();
  return u?.accountType==="WORKER" && u.hospitalId===staffId ? u:null;
}
export async function employeeProfile(id:string){
  return prisma.user.findUniqueOrThrow({where:{id},select:{id:true,firstName:true,lastName:true,email:true,phone:true,nurseType:true,specialties:true,serviceUnits:true,pushRegistry:true,pushTravel:true}});
}
export async function employeeJobs(id:string){
  const now=new Date();
  await expireOffers(now);
  const worker=await prisma.user.findUniqueOrThrow({where:{id},select:{nurseType:true,specialties:true}});
  const rows=await prisma.agencyRequest.findMany({
    where:{closedAt:null,AND:[responseWindow(now),{OR:[{startsAt:{gt:now}},{responses:{none:{workerId:id,matchedAt:{not:null}}}}]}],client:{isDemo:false,archivedAt:null,status:{not:"INACTIVE"}},
      OR:[hospitalShifts(worker),{agencyListing:true,client:{status:{in:["APPROVED","ACTIVE_CLIENT"]}}},{responses:{some:{workerId:id,matchedAt:{not:null}}}}]},
    orderBy:{startsAt:"asc"},select:{id:true,contractId:true,agencyListing:true,specialty:true,nurseType:true,unit:true,startsAt:true,endsAt:true,weeks:true,weeklyHours:true,quantity:true,
      client:{select:{facilityName:true,city:true,state:true}},responses:{where:{workerId:id},select:{interestedAt:true,matchedAt:true,acceptedAt:true}},
      _count:{select:{responses:{where:{matchedAt:{not:null}}}}}},
  });
  return rows.filter(r=>r.responses[0]?.matchedAt || (r.responses[0]?.interestedAt || r.quantity>r._count.responses))
    .map(({quantity,_count,responses,...r})=>({...r,unit:r.contractId?"Travel shift · "+r.unit:r.unit,remaining:Math.max(0,quantity-_count.responses),response:responses[0]??null}));
}
export async function employeeSkills(id:string){
  await upgradeUnstartedSkills(id);
  const rows=await prisma.skillAssessment.findMany({where:{workerId:id,OR:[{closedAt:null},{submittedAt:{not:null}}]},orderBy:{assignedAt:"desc"}});
  return {levels,declaration,items:rows.map(r=>({id:r.id,title:assessmentTitle(r.specialty,r.revision),sections:sections(r.specialty,r.revision),ratings:toLegacyMobileRatings(r.specialty,r.revision,r.ratings),revision:sections(r.specialty,r.revision).length?1:r.revision,questionnaireRevision:r.revision,questionnaire:mobileQuestionnaire(r.specialty,r.revision,r.ratings,r.pacuDetails),version:r.updatedAt.toISOString(),submittedAt:r.submittedAt,approvedAt:r.approvedAt,closedAt:r.closedAt,expires:r.expires}))};
}
export async function employeeChecklist(id:string){
  const p=await prisma.user.findUniqueOrThrow({where:{id},select:{nurseType:true,specialties:true,credentialChecklist:true,agencyChecks:{where:{active:true},select:checkSelect},credentials:{where:{deletedAt:null},select:{id:true,type:true,customName:true,reviewStatus:true,fileName:true,expirationDate:true}}}});
  return checklist(p,new Date()).rows.map(r=>({name:r.name,label:r.label,tone:r.tone,agency:!!r.check,category:r.category,completed:r.check?.completedOn??null,expires:r.check?.expires??null}));
}
