"use server";
import {revalidatePath} from "next/cache";
import {z} from "zod";
import {requireAgencyAdmin} from "@/lib/dal";
import {team,workerSelect} from "@/lib/agency";
import {prisma} from "@/lib/prisma";
import {checklist} from "@/lib/credential-tracker";
import {deadlineList,deadlineSelect} from "@/lib/staff-deadlines";

export async function setDeadlines(workerId:string,items:{id:string;due:string}[],due:string|null){
  const owner=await requireAgencyAdmin();
  const parsed=z.object({workerId:z.string().min(1),items:z.array(z.object({id:z.string(),due:z.string()})).min(1).max(500),due:z.iso.date().nullable()}).safeParse({workerId,items,due});
  if(!parsed.success)return "Select items and a valid date.";
  const result=await prisma.$transaction(async tx=>{
    const worker=await tx.user.findFirst({where:{id:workerId,...team(false)},select:{...workerSelect,deadlines:deadlineSelect}});
    if(!worker)return "Employee unavailable.";
    const open=deadlineList(checklist(worker,new Date()).rows,worker.assessments,worker.deadlines).items;
    if(items.some(i=>!open.some(o=>o.id===i.id&&o.due===i.due)))return "The checklist changed. Review it before saving.";
    const keys=[...new Set(items.map(i=>i.id))];
    await tx.staffDeadline.deleteMany({where:{workerId,item:{in:keys}}});
    if(due)await tx.staffDeadline.createMany({data:keys.map(item=>({workerId,item,due:new Date(due),updatedBy:owner.id}))});
    return due?"Deadlines saved.":"Deadlines cleared.";
  },{isolationLevel:"Serializable"});
  for(const path of ["/admin/staff/"+workerId,"/worker","/worker/credentials","/worker/skills"])revalidatePath(path);
  return result;
}
