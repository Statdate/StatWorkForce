import { z } from "zod";
import { mobileOwner, ownerAlertsOn, ownerDeliveryAvailable } from "@/lib/mobile-owner";
import { prisma } from "@/lib/prisma";
import { corsJson, corsOptionsResponse } from "@/lib/cors";

const json=(data:unknown,status=200)=>corsJson(data,{status,headers:{"Cache-Control":"no-store"}});
const token=z.string().regex(/^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]+\]$/).max(200);
const name=z.string().trim().min(1).max(80).regex(/^[^\r\n<>]+$/);
const input=z.discriminatedUnion("action",[
  z.strictObject({action:z.literal("status"),device:token.optional()}),
  z.strictObject({action:z.literal("profile"),firstName:name,lastName:name,
    phone:z.string().trim().max(30).refine(v=>!v || (/^\+?[\d .()-]+$/.test(v) && /^\d{7,15}$/.test(v.replace(/\D/g,""))))}),
  z.strictObject({action:z.literal("enable"),device:token}),
  z.strictObject({action:z.literal("disable")}),
]);

export async function POST(req:Request){
  const owner=await mobileOwner();
  if(!owner)return json({error:"Sign in as agency owner."},401);
  const result=input.safeParse(await req.json().catch(()=>null));
  if(!result.success)return json({error:"Check both names and the phone number."},400);
  const body=result.data;
  const where={id:owner.id};
  if(body.action==="status"){
    return json({firstName:owner.firstName,lastName:owner.lastName,email:owner.email,phone:owner.phone??"",
      available:ownerDeliveryAvailable(),enabled:ownerAlertsOn(owner)||ownerAlertsOn(owner,true),
      here:!!body.device && body.device===owner.expoPushToken});
  }
  if(body.action==="profile"){
    await prisma.user.update({where,data:{firstName:body.firstName,lastName:body.lastName,phone:body.phone||null}});
  }else if(body.action==="disable"){
    await prisma.user.update({where,data:{adminPushEnabled:false,expoPushToken:null}});
  }else{
    if(!ownerDeliveryAvailable())return json({error:"Admin push delivery is paused on the server."},409);
    await prisma.$transaction(async tx=>{
      await tx.user.updateMany({where:{id:{not:owner.id},expoPushToken:body.device},data:{expoPushToken:null}});
      await tx.user.update({where,data:{adminPushEnabled:true,expoPushToken:body.device}});
    },{isolationLevel:"Serializable"});
  }
  return json({ok:true});
}
export const OPTIONS=corsOptionsResponse;
