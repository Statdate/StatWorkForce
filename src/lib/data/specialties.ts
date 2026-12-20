import "server-only";
import {revalidatePath} from "next/cache";
import {services,team} from "@/lib/agency";
import {activationSkills} from "@/lib/activation-skills";
import {prisma} from "@/lib/prisma";
import {skills,latestRevision} from "@/lib/skills";

export async function saveSpecialtiesFor(id:string,form:FormData){
  const values = form.getAll("specialty");
  const specialties = services.filter(s => values.includes(s));
  if (!specialties.length || values.length !== specialties.length) {
    return {error:"Select at least one valid specialty."};
  }
  const saved = await prisma.$transaction(async tx => {
    const current = await tx.user.findUniqueOrThrow({
      where:{id,...team(false)}, select:{specialties:true,nurseType:true}
    });
    if (JSON.stringify(current.specialties) !== form.get("original")) return false;
    const result = await tx.user.updateMany({
      where:{id,...team(false),specialties:{equals:current.specialties},nurseType:current.nurseType},
      data:{specialties}
    });
    if (!result.count) return false;
    const added = specialties.filter(s => !current.specialties.includes(s));
    const codes = activationSkills(current.nurseType,added,["AUTO"]).filter(code => code !== "RN");
    if (codes.length) await tx.skillAssessment.createMany({
      skipDuplicates:true,
      data:codes.map(code=>({
        workerId:id, specialty:code, currentKey:id+":"+code,
        assignedBy:"staff-profile", revision:latestRevision(code), ratings:skills(code,latestRevision(code)).map(()=>-1)
      }))
    });
    return true;
  });
  if (!saved) return {error:"Your profile changed. Refresh this page before saving again."};
  for (const path of ["/worker","/worker/profile","/worker/skills","/worker/credentials","/admin","/admin/staff","/admin/staff/"+id,"/admin/staff/"+id+"/skills"]) revalidatePath(path);
}
