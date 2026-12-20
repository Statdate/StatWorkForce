"use server";

import {saveSkillsForUser} from "@/lib/data/agency-skills";
import {revalidatePath} from "next/cache";
import {z} from "zod";
import {staffUser,team} from "@/lib/agency";
import {requireAgencyAdmin} from "@/lib/dal";
import {prisma} from "@/lib/prisma";
import {emailAssessment} from "@/lib/staff-mail";
import {skills,specialties,latestRevision} from "@/lib/skills";
import {daysLeft} from "@/lib/credential-tracker";

function refresh(id:string){
  for(const p of ["/worker","/worker/skills","/admin/staff","/admin/staff/"+id,"/admin/staff/"+id+"/skills"])revalidatePath(p);
}

async function create(workerId:string,code:string,author:string,previous?:string) {
  const revision=latestRevision(code),ratings=skills(code,revision).map(()=>-1);
  return prisma.$transaction(async tx=>{
    if(previous){
      const result=await tx.skillAssessment.updateMany({where:{id:previous,workerId,specialty:code,closedAt:null,submittedAt:{not:null}},data:{closedAt:new Date(),currentKey:null}});
      if(!result.count)throw Error("Already renewed");
    }
    return tx.skillAssessment.create({data:{workerId,specialty:code,revision,ratings,currentKey:workerId+":"+code,assignedBy:author},select:{id:true}});
  },{isolationLevel:"Serializable"});
}

export async function manageSkills(input:unknown) {
  const admin=await requireAgencyAdmin();
  const {workerId,code,demo,action,id}=z.object({workerId:z.string(),code:z.string(),demo:z.boolean(),id:z.string().optional(),action:z.enum(["assign","approve","remind","reassess","cancel"])}).parse(input);
  const worker=await prisma.user.findFirst({where:{...team(demo),id:workerId},select:{id:true,email:true}});
  if(!worker||!Object.hasOwn(specialties,code))return "Refresh this profile.";
  const where={workerId,specialty:code,closedAt:null};
  const current=await prisma.skillAssessment.findFirst({where});
  if(action==="assign"?!!current:!current||current.id!==id)return "This assignment changed. Refresh the page.";
  if(action==="remind"&&current){
    if(demo)return "Demo emails are disabled.";
    const message=await emailAssessment(current.id,true);
    refresh(workerId);
    return message;
  }
  let message="";
  if(action==="approve"&&current?.submittedAt&&!current.approvedAt){
    const approved=await prisma.skillAssessment.updateMany({where:{...where,id:current.id,approvedAt:null,submittedAt:current.submittedAt},
      data:{approvedAt:new Date(),approvedBy:admin.id}});
    if(!approved.count)return "Refresh the assessment.";
    message="Self-assessment reviewed and approved.";
  }else if(action==="cancel"&&current&&!current.submittedAt){
    const cancelled=await prisma.skillAssessment.updateMany({where:{...where,id:current.id,submittedAt:null},data:{closedAt:new Date(),currentKey:null}});
    message=cancelled.count?"Assignment withdrawn.":"Refresh the assessment.";
  }else if(action==="assign"||action==="reassess"&&current?.submittedAt){
    let next;
    try {next=await create(workerId,code,admin.id,current?.id);}
    catch {return "Couldn’t create the assignment. Refresh to check for duplicates.";}
    message="Assigned. "+(demo?"Demo email disabled.":worker.email?await emailAssessment(next.id):"No email on file. Available in Skills.");
  }else return "Refresh to check assessment status.";
  refresh(workerId);
  return message;
}

export async function saveSkills(input:unknown) {
  const user=await staffUser();
  const result=await saveSkillsForUser(user,input);
  if ("version" in result) refresh(user.id);
  return result;
}

export async function renewSkills(form:FormData){
  const user=await staffUser();
  const r=await prisma.skillAssessment.findFirst({where:{workerId:user.id,id:String(form.get("id")),closedAt:null,approvedAt:{not:null}}});
  if(!r?.expires||daysLeft(r.expires,new Date())>60)return;
  try {await create(user.id,r.specialty,user.id,r.id);}
  finally {refresh(user.id);}
}
