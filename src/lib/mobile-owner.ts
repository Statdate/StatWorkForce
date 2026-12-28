import "server-only";
import { ownerClaims } from "./session";
import { prisma } from "./prisma";
import { isOwner, agencyHospitalId, ownerBadge } from "./agency-owner";
import { after } from "next/server";
import { sendPushToUser } from "./push";
import type { Prisma } from "@/generated/prisma/client";

const identity={id:true,accountType:true,email:true,badgeNumber:true,hospitalId:true,isActive:true,passwordChangedAt:true,firstName:true,lastName:true,phone:true,adminPushEnabled:true,expoPushToken:true} as const;
export async function mobileOwner(){
  const claims=await ownerClaims();
  if(!claims?.sub)return null;
  const u=await prisma.user.findUnique({where:{id:claims.sub},select:identity});
  return u && isOwner(u) && claims.changed===u.passwordChangedAt?.toISOString()?u:null;
}
// A deliberate owner opt-in never turns on staff broadcasts. Null keeps older clients' behavior.
export const ownerDeliveryAvailable=()=>process.env.EXPO_ADMIN_PUSH_ENABLED!=="false";
export const ownerInterestPushEnabled=()=>ownerDeliveryAvailable() && process.env.OWNER_INTEREST_PUSH_ENABLED!=="false";
export const ownerAlertsOn=(u:{adminPushEnabled:boolean|null;expoPushToken:string|null},interest=false)=>
  ownerDeliveryAvailable() && !!u.expoPushToken && (interest
    ? ownerInterestPushEnabled() && u.adminPushEnabled!==false
    : (u.adminPushEnabled ?? (process.env.EXPO_PUSH_ENABLED==="true")));
export async function alertOwner(tx:Prisma.TransactionClient,title:string,body:string,requestId?:string,interestTitle?:string,workerId?:string){
  const user=await tx.user.findFirst({where:{hospitalId:agencyHospitalId,badgeNumber:ownerBadge},select:identity});
  if(!user||!isOwner(user))return;
  const row=await tx.notification.create({data:{userId:user.id,type:"GENERAL",title,body,payload:{requestId:requestId??null,workerId:workerId??null}}});
  if(ownerAlertsOn(user,!!interestTitle))after(async()=>{
    // Only deliver committed events, without staffing details on the lock screen.
    const event=await prisma.notification.findUnique({where:{id:row.id},select:{user:{select:identity}}});
    if(event && isOwner(event.user) && ownerAlertsOn(event.user,!!interestTitle) && event.user.expoPushToken===user.expoPushToken)
      await sendPushToUser(user.id,interestTitle??"Stat Workforce","Open Stat Workforce to review.",{admin:true,requestId:requestId??null,workerId:workerId??null,destination:/time ?card|punch/i.test(title)?"Timecards":workerId?"Workers":"Requests"},event.user.expoPushToken);
  });
}
