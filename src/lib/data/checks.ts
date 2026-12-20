import "server-only";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { team, value, localDate } from "@/lib/agency";
import { anniversary } from "@/lib/skills";
import { choices, requiredFor } from "@/lib/credential-tracker";
import { addOnboardingChecks, bundledCredentials } from "../onboarding-checks";
import { categoryOf, isDeclination, license } from "@/lib/check-catalog";
export async function applyCheck(admin:{id:string},form:FormData){
  const workerId=value(form,"worker"),demo=value(form,"mode")==="demo";
  const person=await prisma.user.findFirst({where:{...team(demo),id:workerId},select:{specialties:true,nurseType:true,credentialChecklist:true}});
  if(!person)return "Staff record unavailable.";
  const action=value(form,"action"), updatedBy=admin.id;
  if(action==="onboarding"){
    return prisma.$transaction(async tx=>{
      const current=await tx.user.findFirstOrThrow({where:{id:workerId,...team(demo)},select:{
        nurseType:true,specialties:true,credentialChecklist:true,
        agencyChecks:{where:{active:true,facilityId:null},select:{key:true}}
      }});
      const combined=bundledCredentials(current);
      const added=requiredFor({...current,credentialChecklist:combined}).filter(k=>!requiredFor(current).includes(k));
      if(combined.length!==current.credentialChecklist.length)await tx.user.update({where:{id:workerId},data:{credentialChecklist:combined}});
      const count=await addOnboardingChecks(tx,workerId,current.nurseType,updatedBy,current.agencyChecks.map(c=>c.key));
      return count+added.length ? "Onboarding checklist updated. Added "+(count+added.length)+" items." : "No new requirements to add.";
    },{isolationLevel:"Serializable"});
  }
  if(action==="facility"){
    const facilityId=value(form,"facility");
    const hospital=await prisma.agencyHospital.findFirst({where:{id:facilityId,isDemo:demo,archivedAt:null},select:{clearanceKeys:true}});
    if(!hospital)return "Choose a hospital.";
    const docs=choices.filter(([k])=>hospital.clearanceKeys.includes(k)).map(([k])=>k);
    const keys=["CLEARANCE",...hospital.clearanceKeys.filter(k=>categoryOf(k)>=0)];
    await prisma.$transaction(async tx=>{
      if(docs.length){
        const updated=await tx.user.updateMany({where:{id:workerId,...team(demo),credentialChecklist:{equals:person.credentialChecklist}},
          data:{credentialChecklist:[...new Set([...requiredFor(person),...docs])]}});
        if(!updated.count)throw Error("Profile changed");
      }
      for(const key of keys){
        const scope=facilityId+":";
        await tx.agencyCheck.upsert({where:{workerId_key_scope:{workerId,key,scope}},create:{workerId,key,facilityId,scope,updatedBy},update:{active:true}});
      }
    },{isolationLevel:"Serializable"});
  } else if(action==="verify"||action==="correction"||action==="pending"){
    const version=value(form,"version");
    if(!z.iso.datetime().safeParse(version).success)return "Refresh the page.";
    const where={id:value(form,"id"),userId:workerId,deletedAt:null,updatedAt:new Date(version)};
    const record=await prisma.credential.findFirst({where,select:{fileName:true,type:true,credentialNumber:true,issueDate:true,expirationDate:true}});
    if(!record)return "This record changed. Refresh before reviewing.";
    const editDate=action==="verify" && license(record.type);
    const expiry=editDate?value(form,"expirationDate"):record.expirationDate.toISOString().slice(0,10);
    if(action==="verify"){
      if(!z.iso.date().safeParse(expiry).success)return "Enter a valid expiration date.";
      if(expiry<localDate(new Date()))return "This credential has expired.";
      if(record.issueDate && expiry<record.issueDate.toISOString().slice(0,10))return "Expiration cannot precede the issue date.";
      if(editDate){
        if(!record.credentialNumber||value(form,"source")!=="yes")return "Confirm the license number and active status at the primary source.";
      } else if(!record.fileName)return "A document is needed before verification.";
    }
    const changed=await prisma.credential.updateMany({where,data:{
      ...(editDate?{expirationDate:new Date(expiry)}:{}),
      reviewStatus:action==="verify"?"verified":action,reviewedBy:updatedBy,reviewedAt:new Date()
    }});
    if(!changed.count)return "This record changed. Refresh before reviewing.";
  } else if(action==="assign") {
    const keys=Array.from(new Set(form.getAll("check").map(String)));
    const category=Number(value(form,"category"));
    if(!keys.length || keys.some(key=>categoryOf(key)<0||categoryOf(key)!==category))return "Choose at least one item.";
    const facilityId=value(form,"facility")||null;
    if((category===4 && !facilityId) || (facilityId && !await prisma.agencyHospital.findFirst({where:{id:facilityId,isDemo:demo,archivedAt:null},select:{id:true}})))return "Select a hospital.";
    const specialty=value(form,"specialty"),unit=value(form,"unit");
    if(keys.includes("SKILLS")&&!person.specialties.includes(specialty))return "Choose a staff specialty.";
    if(keys.includes("UNIT")&&(!unit||unit.length>80))return "Enter the unit.";
    await prisma.$transaction(keys.map(key=>{
      const scope=(facilityId?facilityId+":":"")+(key==="UNIT"?unit:key==="SKILLS"?specialty:"");
      return prisma.agencyCheck.upsert({where:{workerId_key_scope:{workerId,key,scope}},
        create:{workerId,key,scope,facilityId,updatedBy},update:{active:true,updatedBy}});
    }));
  } else {
    const version=value(form,"version"),date=value(form,"date"),renew=value(form,"renew");
    if(!z.iso.datetime().safeParse(version).success)return "Refresh this page.";
    if(action==="complete" && (!z.iso.date().safeParse(date).success || date>localDate(new Date()) ||
      (renew&&(!z.iso.date().safeParse(renew).success||renew<date))))return "Check the completion and renewal dates.";
    if(!["complete","reset","remove"].includes(action))return "Choose an action.";
    const existing=await prisma.agencyCheck.findFirst({where:{id:value(form,"id"),workerId},select:{key:true,signedAt:true}});
    if(!existing)return "Check unavailable.";
    const declaration=isDeclination(existing.key);
    if(declaration&&action==="complete"&&(!existing.signedAt||date<localDate(existing.signedAt)))
      return "Review the employee signature and use a date on or after signing.";
    const annual=existing&&["KNOWLEDGE","MEDICATION","ANNUAL","MANDATORY"].includes(existing.key);
    const result=await prisma.agencyCheck.updateMany({where:{id:value(form,"id"),workerId,active:true,updatedAt:new Date(version)},
      data:declaration&&action!=="complete"?{active:action!=="remove",signedAt:null,revision:{increment:1},completedOn:null,expires:null,updatedBy}:action==="remove"?{active:false,updatedBy}:{completedOn:action==="complete"?new Date(date):null,expires:action==="complete"?(renew?new Date(renew):annual?anniversary(date):null):null,updatedBy}});
    if(!result.count)return "This record changed. Refresh before editing.";
  }
  return "Checklist updated.";
}
