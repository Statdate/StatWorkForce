import "server-only";
import { ownerClaims } from "./session";
import { prisma } from "./prisma";
import { isOwner, agencyHospitalId, ownerBadge } from "./agency-owner";
import { after } from "next/server";
import { sendPushToUser } from "./push";
import type { Prisma } from "@/generated/prisma/client";

const identity={id:true,accountType:true,email:true,badgeNumber:true,hospitalId:true,isActive:true,passwordChangedAt:true,firstName:true,lastName:true} as const;
export async function mobileOwner(){
  const claims=await ownerClaims();
  if(!claims?.sub)return null;
  const u=await prisma.user.findUnique({where:{id:claims.sub},select:identity});
  return u && isOwner(u) && claims.changed===u.passwordChangedAt?.toISOString()?u:null;
}
export async function alertOwner(tx:Prisma.TransactionClient,title:string,body:string,requestId?:string,pushTitle="Stat Workforce"){
  const user=await tx.user.findFirst({where:{hospitalId:agencyHospitalId,badgeNumber:ownerBadge},select:identity});
  if(!user||!isOwner(user))return;
  const row=await tx.notification.create({data:{userId:user.id,type:"GENERAL",title,body,payload:{requestId:requestId??null}}});
  if(process.env.EXPO_PUSH_ENABLED==="true")after(async()=>{
    // Only deliver committed events, without staffing details on the lock screen.
    const event=await prisma.notification.findUnique({where:{id:row.id},select:{user:{select:identity}}});
    if(event && isOwner(event.user))await sendPushToUser(user.id,pushTitle,"Open Stat Workforce to review.",requestId);
  });
}
