import "server-only";
import type {CurrentUser} from "@/lib/dal";
import {z} from "zod";
import {prisma} from "@/lib/prisma";
import {localDate} from "@/lib/shift-time";
import {ratingsValid,anniversary,detailFields,parseAssessmentDetails,fromLegacyMobileRatings,untouchedUpgrade,MAX_SKILL_RATINGS} from "@/lib/skills";
// Preserve issued assignment IDs, deadlines and every recorded response. A
// version guard prevents an upgrade racing with a worker's save.
export async function upgradeUnstartedSkills(workerId:string){
  const drafts=await prisma.skillAssessment.findMany({where:{workerId,closedAt:null,submittedAt:null,approvedAt:null},
    select:{id:true,specialty:true,revision:true,ratings:true,pacuDetails:true,closedAt:true,submittedAt:true,approvedAt:true,updatedAt:true}});
  let count=0;
  for(const draft of drafts){
    const upgrade=untouchedUpgrade(draft);
    if(!upgrade)continue;
    const result=await prisma.skillAssessment.updateMany({where:{id:draft.id,workerId,revision:draft.revision,updatedAt:draft.updatedAt,closedAt:null,submittedAt:null,approvedAt:null,ratings:{equals:draft.ratings}},data:{...upgrade,updatedAt:new Date()}});
    count+=result.count;
  }
  return count;
}
export async function saveSkillsForUser(user:CurrentUser,input:unknown,legacyMobile=false) {
  const {id,version,ratings:rawRatings,attest,pacuDetails,questionnaireRevision}=z.object({id:z.string(),version:z.iso.datetime(),ratings:z.array(z.number().int().min(-1).max(4)).max(MAX_SKILL_RATINGS),attest:z.boolean(),pacuDetails:z.unknown().optional(),questionnaireRevision:z.number().int().positive().optional()}).parse(input);
  const where={id,workerId:user.id,updatedAt:new Date(version),closedAt:null,submittedAt:null,...(questionnaireRevision!==undefined?{revision:questionnaireRevision}:{})};
  const record=await prisma.skillAssessment.findFirst({where,select:{specialty:true,revision:true}});
  if(!record)return {error:"This assessment changed. Refresh before continuing."};
  const ratings=legacyMobile?fromLegacyMobileRatings(record.specialty,record.revision,rawRatings):rawRatings;
  if(!ratingsValid(record.specialty,record.revision,ratings,attest))return {error:"Check ratings and rate every skill before submitting."};
  const details=pacuDetails===undefined?undefined:parseAssessmentDetails(record.specialty,record.revision,pacuDetails);
  if(pacuDetails!==undefined&&(!detailFields(record.specialty,record.revision).length||details===null))return {error:"Check the supplemental experience and certification fields."};
  const now=new Date();
  const result=await prisma.skillAssessment.updateMany({where,data:{ratings,updatedAt:now,...(details?{pacuDetails:details}:{}),
    ...(attest?{submittedAt:now,attestedName:user.firstName+" "+user.lastName,expires:anniversary(localDate(now))}:{})}});
  if(!result.count)return {error:"This assessment changed. Refresh before continuing."};
  return {version:now.toISOString()};
}
