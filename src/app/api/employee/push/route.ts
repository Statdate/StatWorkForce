import { betaRequest } from "@/lib/private-beta";
import { mobileOwner } from "@/lib/mobile-owner";
import { getEmployee } from "@/lib/data/employee";
import { corsJson,corsOptionsResponse } from "@/lib/cors";
import { prisma } from "@/lib/prisma";
import { z } from "zod";
export async function POST(request:Request){
  const beta=await betaRequest(request,"push");
  if(beta)return beta;
  const u=await getEmployee()??await mobileOwner();
  if(!u)return corsJson({error:"Not authenticated"},{status:401});
  const parsed=z.object({token:z.string().regex(/^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]+\]$/).max(200),remove:z.boolean().optional()}).safeParse(await request.json().catch(()=>null));
  if(!parsed.success)return corsJson({error:"Invalid push token"},{status:400});
  const {token,remove}=parsed.data;
  if(remove)await prisma.user.updateMany({where:{id:u.id,expoPushToken:token},data:{expoPushToken:null}});
  // Never let an automatic registration move a manually selected admin device.
  else if("adminPushEnabled" in u && u.adminPushEnabled!=null)return corsJson({ok:true});
  else await prisma.$transaction(async tx=>{
    await tx.user.updateMany({where:{id:{not:u.id},expoPushToken:token},data:{expoPushToken:null}});
    await tx.user.update({where:{id:u.id},data:{expoPushToken:token}});
  },{isolationLevel:"Serializable"});
  return corsJson({ok:true});
}
export const OPTIONS=corsOptionsResponse;
