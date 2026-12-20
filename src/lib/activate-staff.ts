import "server-only";
import {randomBytes} from "node:crypto";
import {after} from "next/server";
import type {Prisma,StaffEnrollment} from "@/generated/prisma/client";
import {staffId} from "./agency-scope";
import {prisma} from "./prisma";
import {addOnboardingChecks} from "./onboarding-checks";
import {activationSkills} from "./activation-skills";
import {skills,latestRevision} from "./skills";
import {emailAssessment} from "./staff-mail";

// Call only after atomically consuming an approved invitation.
export async function activateRecord(tx:Prisma.TransactionClient,record:StaffEnrollment,hash:string,previous=hash){
      const email=record.email;
      const {firstName,lastName,nurseType,specialty,additionalSpecialties}=record;
      const specialties=[specialty,...additionalSpecialties];
      if(record.preference) await tx.staffingInquiry.create({data:{
        type:"NURSE",name:firstName+" "+lastName,email,
        details:[nurseType,specialties.join(" / "),record.preference].join(" · "),message:"Staff account activated. "+(record.notes??"")
      }});
      const select={id:true,passwordChangedAt:true,nurseType:true,specialties:true};
      const subscriptions = (["TRAVEL","REGISTRY"] as const)
        .filter(kind => kind === "TRAVEL" ? record.travelAlerts : record.registryAlerts)
        .map(kind => ({ kind, email }));
      const user=record.workerId ? await tx.user.update({
        where:{id:record.workerId,accountType:"WORKER",hospitalId:staffId,isActive:true,AND:[{email:null}],passwordHash:previous},
        data:{email,passwordHash:hash,passwordChangedAt:new Date()},select
      }) : await tx.user.create({data:{
        credentialChecklist:["AUTO","ONBOARDING"],
        jobSubscriptions: { create: subscriptions },
        email,firstName,lastName,nurseType,specialties,passwordHash:hash,passwordChangedAt:new Date(),
        badgeNumber:"SW-S-"+randomBytes(8).toString("hex").toUpperCase(),accountType:"WORKER",
        hospital:{connectOrCreate:{where:{id:staffId},create:{id:staffId,name:"Stat Workforce staff"}}},
      },select});
      // Existing badge accounts retain their reviewed checklist on login migration.
      if(!record.workerId)await addOnboardingChecks(tx,user.id,user.nurseType,"activation");
      const codes=activationSkills(user.nurseType,user.specialties,record.skillPlan);
      if(codes.length){
        // currentKey protects existing drafts and submitted assessments, even on badge migration.
        await tx.skillAssessment.createMany({skipDuplicates:true,data:codes.map(code=>({
          workerId:user.id,currentKey:user.id+":"+code,specialty:code,
          assignedBy:record.skillPlan.includes("AUTO")?"activation":"activation-override",
          revision:latestRevision(code),ratings:skills(code,latestRevision(code)).map(()=>-1)
        }))});
      }
      return user;
}

export function sendOpenSkills(user:{id:string}){
  after(async()=>{
    const open=await prisma.skillAssessment.findMany({
      where:{workerId:user.id,closedAt:null,submittedAt:null},select:{id:true}
    });
    for(const assessment of open) await emailAssessment(assessment.id);
  });
}
