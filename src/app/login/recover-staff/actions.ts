"use server";

import {createHash,randomBytes} from "node:crypto";
import {z} from "zod";
import {requireAgencyAdmin} from "@/lib/dal";
import {team} from "@/lib/agency-scope";
import {prisma} from "@/lib/prisma";
import {sendBadgeRecovery} from "@/lib/staff-mail";
import {hashPassword,validateNewPassword} from "@/lib/password";

const digest=(token:string)=>createHash("sha256").update(token).digest("hex");
const active=()=>({declinedAt:null,expiresAt:{gt:new Date()},tokenHash:{not:null},workerId:{not:null}});
const expired="This reset link is invalid or expired. Ask the agency for a new one.";

export async function issue(id:string,_:string,data:FormData){
  await requireAgencyAdmin();
  const email=String(data.get("email")).trim().toLowerCase();
  if(!id||email.length>254||!z.email().safeParse(email).success)return "Check the recovery address.";
  const invite=await prisma.staffEnrollment.findFirst({where:{id,...active()}});
  if(!invite?.workerId)return "Refresh the invitation.";
  const worker=await prisma.user.findFirst({where:{id:invite.workerId,...team(false),email:null},select:{passwordChangedAt:true}});
  if(!worker)return "Check the staff account.";
  const token=randomBytes(32).toString("base64url");
  const resetDigest=digest(token);
  const result=await prisma.staffEnrollment.updateMany({
    where:{id,...active(),workerId:invite.workerId,tokenHash:invite.tokenHash,resetDigest:invite.resetDigest},
    data:{resetDigest,resetUntil:new Date(Date.now()+1800000),resetVersion:worker.passwordChangedAt}
  });
  if(!result.count)return "Refresh the invitation.";
  if(await sendBadgeRecovery(email,token))return "Reset sent to "+email+".";
  await prisma.staffEnrollment.updateMany({where:{id,resetDigest},data:{resetDigest:null,resetUntil:null,resetVersion:null}});
  return "Delivery failed. Try again.";
}

export async function reset(_:string,data:FormData){
  const token=String(data.get("token"));
  if(!/^[A-Za-z0-9_-]{43}$/.test(token))return expired;
  const next=validateNewPassword(data);
  if(!next.password)return next.error ?? expired;
  const resetDigest=digest(token);
  const valid=()=>({...active(),resetDigest,resetUntil:{gt:new Date()}});
  const invite=await prisma.staffEnrollment.findFirst({where:valid()});
  const id=invite?.workerId;
  if(!id)return expired;
  const passwordHash=await hashPassword(next.password);
  const ok=await prisma.$transaction(async tx=>{
    const claimed=await tx.staffEnrollment.updateMany({
      where:{...valid(),workerId:id},data:{resetDigest:null,resetUntil:null,resetVersion:null}
    });
    if(!claimed.count)return false;
    const updated=await tx.user.updateMany({
      where:{id,...team(false),email:null,passwordChangedAt:invite.resetVersion},
      data:{passwordHash,passwordChangedAt:new Date()}
    });
    return updated.count===1;
  });
  return ok?"saved":expired;
}
