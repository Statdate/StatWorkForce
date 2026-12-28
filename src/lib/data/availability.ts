import "server-only";
import { alertOwner } from "@/lib/mobile-owner";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { batchLimit, checkDates, normalizeTime } from "@/lib/shift-time";
const selection = z.object({
  dates: z.array(z.iso.date()).min(1).max(batchLimit),
  start: z.string().max(5).transform(normalizeTime),
  end: z.string().max(5).transform(normalizeTime),
});
const removal = z.array(z.object({id:z.string().min(1).max(100),startsAt:z.date(),endsAt:z.date()})).min(1).max(batchLimit);

export async function saveHours(input:unknown,workerId:string) {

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
      if(added.length){
        const w=await tx.user.findUniqueOrThrow({where:{id:workerId},select:{firstName:true,lastName:true}});
        await alertOwner(tx,"Availability posted",w.firstName+" "+w.lastName+" · "+added.length+" dates",undefined,undefined,workerId);
      }
      return {added,skipped};
    },{isolationLevel:"Serializable"});

    return result;
  } catch {
    return {error:"Couldn’t save your availability. Refresh the page to check your hours and try again."};
  }
}

export async function removeHours(input:unknown,workerId:string) {

  const parsed=removal.safeParse(input);
  if(!parsed.success) return {error:"Choose saved dates to remove."};
  // A stale tab must never undo a shift that has since been edited.
  const slots=parsed.data;
  try {
    const result=await prisma.agencyAvailability.deleteMany({
      where:{workerId,endsAt:{gt:new Date()},OR:slots},
    });

    return {removed:result.count};
  } catch {
    return {error:"Couldn’t remove your dates. Refresh and try again."};
  }
}
