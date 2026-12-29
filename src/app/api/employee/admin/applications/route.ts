import {z} from "zod";
import {mobileOwner} from "@/lib/mobile-owner";
import {inviteAsUser} from "@/lib/data/staff-invite";
import {prisma} from "@/lib/prisma";
import {revalidatePath} from "next/cache";

export {corsOptionsResponse as OPTIONS} from "@/lib/cors";
const json=(body:unknown,status=200)=>Response.json(body,{status,headers:{"Access-Control-Allow-Origin":"*","Cache-Control":"private, no-store"}});
const pending={workerId:null,declinedAt:null,preference:{not:null},tokenHash:null};
export async function GET(){
  if(!await mobileOwner())return json({error:"Owner access required."},403);
  const applications=await prisma.staffEnrollment.findMany({where:pending,orderBy:{createdAt:"asc"},
    select:{id:true,firstName:true,lastName:true,nurseType:true,email:true,specialty:true,additionalSpecialties:true,preference:true}});
  return json({applications});
}
export async function POST(req:Request){
  const actor=await mobileOwner();
  if(!actor)return json({error:"Owner access required."},403);
  const input=z.strictObject({id:z.string().min(1).max(100),action:z.enum(["invite","decline"])}).safeParse(await req.json().catch(()=>null));
  if(!input.success)return json({error:"Invalid selection."},400);
  const {id,action}=input.data;
  if(action==="decline"){
    const result=await prisma.staffEnrollment.updateMany({where:{id,...pending},data:{declinedAt:new Date(),allowRecovery:false,resetDigest:null,resetUntil:null,resetVersion:null,expiresAt:null,sentAt:null}});
    if(!result.count)return json({error:"Application changed. Refresh."},409);
    revalidatePath("/admin/staff");
    return json({message:"Declined. Restore from Applications on the website if needed."});
  }
  const form=new FormData();
  form.set("request",id);
  const result=await inviteAsUser(actor,form,true);
  if(result.error)return json({error:result.error},409);
  return json({message:result.link?"Invitation saved. Email unconfirmed. Review delivery on the website.":result.message});
}
