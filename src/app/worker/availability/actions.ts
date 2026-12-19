"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAgencyAdmin } from "@/lib/dal";
import { staffUser, team } from "@/lib/agency";
import { prisma } from "@/lib/prisma";
import { saveHours,removeHours } from "@/lib/data/availability";
export type Target={id:string;demo:boolean};
async function resolveWorker(target?:Target) {
  if(target===undefined) return (await staffUser()).id;
  await requireAgencyAdmin();
  const parsed=z.object({id:z.string().min(1),demo:z.boolean()}).parse(target);
  return (await prisma.user.findFirstOrThrow({where:{...team(parsed.demo),id:parsed.id},select:{id:true}})).id;
}
function refresh(target?:Target) {
  if(target) revalidatePath("/admin/staff/"+target.id);
  for (const path of ["/worker/availability","/worker","/admin","/admin/staff"]) revalidatePath(path);
}

export async function saveDates(input: unknown,target?:Target) {
  const result=await saveHours(input,await resolveWorker(target));
  refresh(target);
  return result;
}
export async function removeDates(input: unknown,target?:Target) {
  const result=await removeHours(input,await resolveWorker(target));
  refresh(target);
  return result;
}
