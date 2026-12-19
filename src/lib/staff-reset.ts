import "server-only";
import {createHash,randomBytes} from "node:crypto";
import type {Prisma} from "@/generated/prisma/client";
import {prisma} from "./prisma";
import {team} from "./agency-scope";
import {ownerEmail} from "./agency-owner";
import {clearLoginAttempts} from "./auth";
import {hashPassword} from "./password";
import {activateRecord,sendOpenSkills} from "./activate-staff";
import {sendStaffReset} from "./staff-mail";

const digest=(text:string)=>createHash("sha256").update(text).digest("hex");
const lifetime=30*60_000;
async function target(db:Prisma.TransactionClient,email:string){
  if(email===ownerEmail())return null;
  const select={id:true,passwordHash:true,badgeNumber:true};
  const account=await db.user.findFirst({where:{...team(false),email},select});
  if(account)return {account,invite:null,version:digest(JSON.stringify([account.id,account.passwordHash]))};
  const invite=await db.staffEnrollment.findUnique({where:{email,declinedAt:null}});
  if(!invite)return null;
  const approved=!!invite.tokenHash && !!invite.expiresAt && invite.expiresAt>new Date();
  if(invite.tokenHash&&!approved)return null;
  if(!approved&&(!invite.passwordHash||invite.workerId))return null;
  // An invitation alone cannot authorize takeover of an existing badge.
  if(invite.workerId&&!invite.allowRecovery)return null;
  const worker=invite.workerId?await db.user.findFirst({where:{...team(false),id:invite.workerId,email:null},select}):null;
  if(invite.workerId&&!worker)return null;
  return {account:worker,invite,version:digest(JSON.stringify([invite.id,invite.tokenHash,invite.passwordHash,worker?.id,worker?.passwordHash]))};
}

export async function deliverReset(email:string){
  const current=await target(prisma,email);
  if(!current)return;
  const token="self."+randomBytes(32).toString("base64url");
  const data={digest:digest(token),version:current.version,issuedAt:new Date()};
  const old=await prisma.staffReset.findUnique({where:{email}});
  if(old){
    if(old.version===data.version && Date.now()-old.issuedAt.getTime()<120000)return;
    if(!(await prisma.staffReset.updateMany({where:{email,digest:old.digest},data})).count)return;
  }else if(!(await prisma.staffReset.createMany({data:[{email,...data}],skipDuplicates:true})).count)return;
  if(!await sendStaffReset(email,token,!!current.invite?.tokenHash))
    await prisma.staffReset.deleteMany({where:{email,digest:data.digest}});
}

export async function redeem(token:string,password:string){
  const valid=()=>({digest:digest(token),issuedAt:{gt:new Date(Date.now()-lifetime)}});
  const grant=await prisma.staffReset.findFirst({where:valid()});
  if(!grant)return null;
  const {email}=grant;
  const hash=await hashPassword(password);
  const result=await prisma.$transaction(async tx=>{
    if(!(await tx.staffReset.deleteMany({where:valid()})).count)return null;
    const current=await target(tx,email);
    if(!current||current.version!==grant.version)return null;
    const {invite,account}=current;
    if(invite){
      const where={id:invite.id,email,declinedAt:null,passwordHash:invite.passwordHash,tokenHash:invite.tokenHash,workerId:invite.workerId,allowRecovery:invite.allowRecovery};
      if(!invite.tokenHash){
        if(!(await tx.staffEnrollment.updateMany({where,data:{passwordHash:hash}})).count)return null;
        return {status:"pending",badge:null,id:null};
      }
      if(!(await tx.staffEnrollment.deleteMany({where:{...where,skillPlan:{equals:invite.skillPlan},expiresAt:{gt:new Date()}}})).count)return null;
      const user=await activateRecord(tx,invite,hash,account?.passwordHash);
      return {status:"ready",badge:account?.badgeNumber,id:user.id};
    }
    if(!account)return null;
    const changed=await tx.user.updateMany({where:{...team(false),id:account.id,email,passwordHash:account.passwordHash},data:{passwordHash:hash,passwordChangedAt:new Date()}});
    return changed.count?{status:"ready",badge:account.badgeNumber,id:null}:null;
  },{isolationLevel:"Serializable"});
  if(result){
    clearLoginAttempts(email);
    if(result.badge)clearLoginAttempts(result.badge);
    if(result.id)sendOpenSkills({id:result.id});
  }
  return result?.status;
}
