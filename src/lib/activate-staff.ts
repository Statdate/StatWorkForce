import "server-only";
import {randomBytes} from "node:crypto";
import {after} from "next/server";
import type {Prisma,StaffEnrollment} from "@/generated/prisma/client";
import {staffId} from "./agency-scope";
import {prisma} from "./prisma";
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
      if(record.workerId) return tx.user.update({
        where:{id:record.workerId,accountType:"WORKER",hospitalId:staffId,isActive:true,AND:[{email:null}],passwordHash:previous},
        data:{email,passwordHash:hash,passwordChangedAt:new Date()},select:{id:true,passwordChangedAt:true}
      });
      const subscriptions = (["TRAVEL","REGISTRY"] as const)
        .filter(kind => kind === "TRAVEL" ? record.travelAlerts : record.registryAlerts)
        .map(kind => ({ kind, email }));
      return tx.user.create({data:{
        jobSubscriptions: { create: subscriptions },
        email,firstName,lastName,nurseType,specialties,passwordHash:hash,passwordChangedAt:new Date(),
        badgeNumber:"SW-S-"+randomBytes(8).toString("hex").toUpperCase(),accountType:"WORKER",
        hospital:{connectOrCreate:{where:{id:staffId},create:{id:staffId,name:"Stat Workforce staff"}}},
      },select:{id:true,passwordChangedAt:true}});
}

export function sendOpenSkills(user:{id:string}){
  after(async()=>{
    const open=await prisma.skillAssessment.findMany({
      where:{workerId:user.id,closedAt:null,submittedAt:null},select:{id:true}
    });
    for(const assessment of open) await emailAssessment(assessment.id);
  });
}
