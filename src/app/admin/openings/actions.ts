"use server";
import { requireAgencyAdmin } from "@/lib/dal";
import { alertOwner } from "@/lib/mobile-owner";
import { interval,nurseTypes,services,value } from "@/lib/agency";
import { prisma } from "@/lib/prisma";
import { queueJobAlerts } from "@/lib/job-alerts";
import { queueEmployeeOpening,processEmployeePushes } from "@/lib/employee-push";
import { dispatchJobAlerts } from "@/lib/staff-mail";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

export async function publishOpening(form:FormData){
  await requireAgencyAdmin();
  const slot=interval(form),clientId=value(form,"client"),unit=value(form,"unit"),specialty=value(form,"specialty"),nurseType=value(form,"nurseType");
  const travel=value(form,"kind")==="travel",quantity=Number(value(form,"quantity")),weeks=Number(value(form,"weeks")),weeklyHours=Number(value(form,"weeklyHours"));
  const valid=(n:number,max:number)=>Number.isInteger(n)&&n>0&&n<=max;
  if(!slot||!unit||unit.length>100||!services.includes(specialty)||!nurseTypes.includes(nurseType)||!valid(quantity,100)||(travel&&(!valid(weeks,52)||!valid(weeklyHours,168))))redirect("/admin/openings?notice=Check+the+opening+details");
  const outcome=await prisma.$transaction(async tx=>{
    const client=await tx.agencyHospital.findFirst({where:{id:clientId,isDemo:false,archivedAt:null,status:{in:["APPROVED","ACTIVE_CLIENT"]}},select:{id:true}});
    if(!client)return "Choose an approved facility.";
    const data={...slot,clientId,unit,specialty,nurseType,quantity,weeks:travel?weeks:null,weeklyHours:travel?weeklyHours:null,agencyListing:true};
    const duplicate=await tx.agencyRequest.findFirst({where:{...data,...(!travel?{agencyListing:undefined,quantity:undefined,unit:{equals:unit,mode:"insensitive" as const}}:{}),closedAt:null},select:{id:true}});
    if(duplicate)return "An identical opening already exists.";
    const job=await tx.agencyRequest.create({data});
    await alertOwner(tx,travel?"Travel contract posted":"Registry shift posted",specialty+" · "+unit,job.id);
    await queueJobAlerts(tx,job);await queueEmployeeOpening(tx,job);
    return "Opening published. Matching employees will receive their selected alerts.";
  },{isolationLevel:"Serializable"});
  after(async()=>{await Promise.allSettled([dispatchJobAlerts(),processEmployeePushes()]);});
  for(const p of ["/admin","/admin/openings","/worker","/jobs"])revalidatePath(p);
  redirect("/admin/openings?notice="+encodeURIComponent(outcome));
}
export async function closeOpening(form:FormData){
  await requireAgencyAdmin();
  const {count}=await prisma.agencyRequest.updateMany({where:{id:value(form,"id"),agencyListing:true,closedAt:null,responses:{none:{matchedAt:{not:null}}}},data:{closedAt:new Date()}});
  for(const p of ["/admin","/admin/openings","/worker","/jobs"])revalidatePath(p);
  redirect("/admin/openings?notice="+encodeURIComponent(count?"Opening closed.":"Opening has a match or is already closed. Coordinate with the nurse first."));
}
