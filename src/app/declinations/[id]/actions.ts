"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/dal";
import { isStaff,team } from "@/lib/agency-scope";
import { isDeclination } from "@/lib/check-catalog";
import { formFor } from "@/lib/declination";
import { prisma } from "@/lib/prisma";

export async function sign(id:string, previous:string, data:FormData) {
  const user=await requireRole("WORKER");
  const stale="This request changed. Refresh and review it again.";
  if(!isStaff(user.hospitalId)||typeof id!=="string")return stale;
  const normalize=(s:string)=>s.trim().replace(/\s+/g," ");
  const signature=normalize(String(data.get("signature")??""));
  if(!signature||signature.toLowerCase()!==normalize(user.firstName+" "+user.lastName).toLowerCase()||data.get("agree")!=="yes")
    return "Enter your name as shown and confirm your intent to sign.";
  const saved=await prisma.$transaction(async tx=>{
    const where={id,workerId:user.id,active:true,signedAt:null,completedOn:null,worker:team(false)};
    const c=await tx.agencyCheck.findFirst({where,include:{facility:{select:{facilityName:true}}}});
    if(!c||!isDeclination(c.key)||data.get("stamp")!==c.updatedAt.toISOString())return false;
    const signedAt=new Date();
    const snapshot=formFor(c.key,c.facility?.facilityName,signedAt);
    if(data.get("snapshot")!==JSON.stringify(snapshot))return false;
    const updated=await tx.agencyCheck.updateMany({where:{...where,updatedAt:c.updatedAt,revision:c.revision},data:{signedAt,updatedBy:user.id}});
    if(!updated.count)return false;
    await tx.vaccineDeclination.create({data:{checkId:id,revision:c.revision,signature,signerId:user.id,signedAt,...snapshot}});
    return true;
  });
  if(!saved)return stale;
  for(const path of ["/declinations/"+id,"/worker","/worker/credentials","/admin/staff/"+user.id,"/admin/staff","/admin"])revalidatePath(path);
  return "";
}
