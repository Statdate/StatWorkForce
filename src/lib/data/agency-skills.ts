import "server-only";
import type {CurrentUser} from "@/lib/dal";
import {z} from "zod";
import {prisma} from "@/lib/prisma";
import {localDate} from "@/lib/shift-time";
import {ratingsValid,anniversary,isExpandedPacu,parsePacuDetails,fromLegacyMobileRatings,skills} from "@/lib/skills";
// Upgrade untouched drafts in place only when the new app is running. Existing
// responses, signed records, assignment IDs and linked deadlines are preserved.
async function upgradeUnstarted(workerId:string,specialty:"PACU"|"ICU"){
  const result=await prisma.skillAssessment.updateMany({where:{workerId,specialty,revision:1,closedAt:null,submittedAt:null,approvedAt:null,ratings:{equals:skills(specialty,1).map(()=>-1)}},data:{revision:2,ratings:skills(specialty,2).map(()=>-1),updatedAt:new Date()}});
  return result.count;
}
export async function upgradeUnstartedPacu(workerId:string){return upgradeUnstarted(workerId,"PACU");}
export async function upgradeUnstartedAssessments(workerId:string){
  return await upgradeUnstartedPacu(workerId)+await upgradeUnstarted(workerId,"ICU");
}
export async function saveSkillsForUser(user:CurrentUser,input:unknown,legacyMobile=false) {
  const {id,version,ratings:rawRatings,attest,pacuDetails}=z.object({id:z.string(),version:z.iso.datetime(),ratings:z.array(z.number().int().min(-1).max(4)).max(150),attest:z.boolean(),pacuDetails:z.unknown().optional()}).parse(input);
  const where={id,workerId:user.id,updatedAt:new Date(version),closedAt:null,submittedAt:null};
  const record=await prisma.skillAssessment.findFirst({where,select:{specialty:true,revision:true}});
  if(!record)return {error:"This assessment changed. Refresh before continuing."};
  const ratings=legacyMobile?fromLegacyMobileRatings(record.specialty,record.revision,rawRatings):rawRatings;
  if(!ratingsValid(record.specialty,record.revision,ratings,attest))return {error:"Check ratings and rate every skill before submitting."};
  const details=pacuDetails===undefined?undefined:parsePacuDetails(pacuDetails);
  if(pacuDetails!==undefined&&(!isExpandedPacu(record.specialty,record.revision)||details===null))return {error:"Check the PACU experience and certification fields."};
  const now=new Date();
  const result=await prisma.skillAssessment.updateMany({where,data:{ratings,updatedAt:now,...(details?{pacuDetails:details}:{}),
    ...(attest?{submittedAt:now,attestedName:user.firstName+" "+user.lastName,expires:anniversary(localDate(now))}:{})}});
  if(!result.count)return {error:"This assessment changed. Refresh before continuing."};
  return {version:now.toISOString()};
}
