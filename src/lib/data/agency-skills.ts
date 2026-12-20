import "server-only";
import type {CurrentUser} from "@/lib/dal";
import {z} from "zod";
import {prisma} from "@/lib/prisma";
import {localDate} from "@/lib/shift-time";
import {skills,anniversary,supportsRevision} from "@/lib/skills";
export async function saveSkillsForUser(user:CurrentUser,input:unknown) {
  const {id,version,ratings,attest}=z.object({id:z.string(),version:z.iso.datetime(),ratings:z.array(z.number().int().min(-1).max(4)).max(150),attest:z.boolean()}).parse(input);
  const where={id,workerId:user.id,updatedAt:new Date(version),closedAt:null,submittedAt:null};
  const record=await prisma.skillAssessment.findFirst({where,select:{specialty:true,revision:true}});
  if(!record||!supportsRevision(record.specialty,record.revision))return {error:"This assessment changed. Refresh before continuing."};
  if(ratings.length!==skills(record.specialty,record.revision).length||attest&&ratings.includes(-1))return {error:"Rate every skill before submitting."};
  const now=new Date();
  const result=await prisma.skillAssessment.updateMany({where,data:{ratings,updatedAt:now,
    ...(attest?{submittedAt:now,attestedName:user.firstName+" "+user.lastName,expires:anniversary(localDate(now))}:{})}});
  if(!result.count)return {error:"This assessment changed. Refresh before continuing."};
  return {version:now.toISOString()};
}
