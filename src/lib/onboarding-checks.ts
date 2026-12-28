import type {Prisma} from "@/generated/prisma/client";
import {requiredFor,type Checklist} from "./credential-tracker";

// These are review tasks. Facility-specific orders, doses and signed exceptions
// are assigned separately. Never assume a review has been completed.
const standard=[
  "RESUME","HISTORY","REFERENCES",
  "PHYSICAL","TB","RESP_FORM","FIT","DRUG",
  "HBSAB","MMR_TITER","VZV_IGG","HEP_B","MMR","VARICELLA","TDAP","FLU","COVID",
  "BACKGROUND","OIG","SAM","I9","EMPLOYMENT",
  "PRIVACY_AWARENESS","HAND_HYGIENE_AWARENESS","HARASSMENT","BLOODBORNE",
  "HIPAA","OSHA","INFECTION","FIRE","VIOLENCE","MANDATORY"
];
const equivalents:Record<string,string[]>={
  FIT:["FIT_QUAL"],PHYSICAL:["CONCENTRA_PHYSICAL"],TB:["TB_SKIN"],
  FLU:["FLU_DECLINATION"],COVID:["COVID_DECLINATION"],
};
export function onboardingKeys(role:string,existing:string[]=[]){
  const keys=[...standard];
  if(role==="RN"||role==="LVN")keys.push("EDUCATION","KNOWLEDGE","MEDICATION");
  return keys.filter(key=>!existing.includes(key)&&!equivalents[key]?.some(k=>existing.includes(k)));
}

export async function addOnboardingChecks(tx:Prisma.TransactionClient,workerId:string,role:string,updatedBy:string,existing:string[]=[]){
  const keys=onboardingKeys(role,existing);
  if(!keys.length)return 0;
  const result=await tx.agencyCheck.createMany({
    data:keys.map(key=>({workerId,key,scope:"",updatedBy})),skipDuplicates:true
  });
  return result.count;
}

export function bundledCredentials(person:Checklist){
  const defaults=["AUTO","ONBOARDING"];
  if(person.credentialChecklist.includes("AUTO"))return [...new Set([...person.credentialChecklist,...defaults])];
  return [...new Set([...person.credentialChecklist,...requiredFor({...person,credentialChecklist:defaults})])];
}
