"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAgencyAdmin } from "@/lib/dal";
import { staffUser, team } from "@/lib/agency";
import { prisma } from "@/lib/prisma";
import { batchLimit, checkDates, normalizeTime } from "@/lib/shift-time";

const selection = z.object({
  dates: z.array(z.iso.date()).min(1).max(batchLimit),
  start: z.string().max(5).transform(normalizeTime),
  end: z.string().max(5).transform(normalizeTime),
});
const removal = z.array(z.object({id:z.string().min(1).max(100),startsAt:z.date(),endsAt:z.date()})).min(1).max(batchLimit);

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
  const workerId=await resolveWorker(target);
  const parsed = selection.safeParse(input);
  if (!parsed.success || !parsed.data.start || !parsed.data.end || parsed.data.start===parsed.data.end)
    return { error:"Choose dates and two different 24-hour times." };
  const {dates,start,end}=parsed.data;
  try {
    const result=await prisma.$transaction(async tx=>{
      const now=new Date();
      const existing=await tx.agencyAvailability.findMany({where:{workerId,endsAt:{gt:now}}, select:{startsAt:true,endsAt:true}});
      const {ready,skipped}=checkDates(dates,start,end,existing,now);
      const added=ready.length ? await tx.agencyAvailability.createManyAndReturn({
        data:ready.map(({startsAt,endsAt})=>({workerId,startsAt,endsAt})),
        select:{id:true,startsAt:true,endsAt:true},
      }) : [];
      return {added,skipped};
    },{isolationLevel:"Serializable"});
    refresh(target);
    return result;
  } catch {
    return {error:"Couldn’t save your availability. Refresh the page to check your hours and try again."};
  }
}

export async function removeDates(input: unknown,target?:Target) {
  const workerId=await resolveWorker(target);
  const parsed=removal.safeParse(input);
  if(!parsed.success) return {error:"Choose saved dates to remove."};
  // A stale tab must never undo a shift that has since been edited.
  const slots=parsed.data;
  try {
    const result=await prisma.agencyAvailability.deleteMany({
      where:{workerId,endsAt:{gt:new Date()},OR:slots},
    });
    refresh(target);
    return {removed:result.count};
  } catch {
    return {error:"Couldn’t remove your dates. Refresh and try again."};
  }
}
