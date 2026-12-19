import { betaRequest } from "@/lib/private-beta";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { getEmployee } from "@/lib/data/employee";
import { saveHours,removeHours } from "@/lib/data/availability";
import { shift,localDate } from "@/lib/shift-time";
import { prisma } from "@/lib/prisma";
import { corsJson,corsOptionsResponse } from "@/lib/cors";

const json=(data:unknown,status=200)=>corsJson(data,{status,headers:{"Cache-Control":"no-store"}});
export async function GET(request:Request){
  const beta=await betaRequest(request,"availability");
  if(beta)return beta;
  const u=await getEmployee();
  if(!u)return json({error:"Sign in again."},401);
  const now=new Date();
  const saved=await prisma.agencyAvailability.findMany({where:{workerId:u.id,endsAt:{gt:now}},orderBy:{startsAt:"asc"},select:{id:true,startsAt:true,endsAt:true}});
  return json({today:localDate(now),saved:saved.map(s=>({...s,date:localDate(s.startsAt),label:shift(s)}))});
}
const remove=z.object({id:z.string(),startsAt:z.iso.datetime(),endsAt:z.iso.datetime()});
export async function POST(req:Request){
  const beta=await betaRequest(req,"availability");
  if(beta)return beta;
  const u=await getEmployee();
  if(!u)return json({error:"Sign in again."},401);
  const input=await req.json().catch(()=>null);
  const slot=remove.safeParse(input?.remove);
  const result=slot.success?await removeHours([{id:slot.data.id,startsAt:new Date(slot.data.startsAt),endsAt:new Date(slot.data.endsAt)}],u.id):await saveHours(input,u.id);
  if("error" in result && result.error)return json(result,400);
  for(const path of ["/worker/availability","/worker","/admin","/admin/staff","/admin/staff/"+u.id])revalidatePath(path);
  return json(result);
}
export const OPTIONS=corsOptionsResponse;
