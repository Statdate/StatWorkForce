import "server-only";
import {createHash,randomBytes} from "node:crypto";
import type {Prisma} from "@/generated/prisma/client";
import {prisma} from "./prisma";
import {clearLoginAttempts,hospitalLoginFilter} from "./auth";
import {ownerEmail} from "./agency-owner";
import {hashPassword} from "./password";
import {sendHospitalReset} from "./staff-mail";

const digest=(value:string)=>createHash("sha256").update(value).digest("hex");
// Use a non-email key in the existing reset store to isolate hospital grants.
const prefix="hospital:";
async function target(db:Prisma.TransactionClient,email:string){
  if(email===ownerEmail())return null;
  const rows=await db.user.findMany({where:hospitalLoginFilter(email),take:2,
    select:{id:true,hospitalId:true,accountType:true,passwordHash:true,email:true,badgeNumber:true,
      hospital:{select:{agencyClient:{select:{isDemo:true}}}}}});
  const user=rows[0];
  if(rows.length!==1||!user.email||user.hospital.agencyClient?.isDemo)return null;
  const version=digest(JSON.stringify([user.id,user.hospitalId,user.accountType,user.passwordHash]));
  return {user,version};
}

export async function deliverHospitalReset(address:string){
  const current=await target(prisma,address);
  if(!current)return;
  const email=prefix+address;
  const token="hospital."+randomBytes(32).toString("base64url");
  const data={digest:digest(token),version:current.version,issuedAt:new Date()};
  const old=await prisma.staffReset.findUnique({where:{email}});
  if(old){
    if(old.version===data.version && Date.now()-old.issuedAt.getTime()<120000)return;
    if(!(await prisma.staffReset.updateMany({where:{email,digest:old.digest},data})).count)return;
  }else if(!(await prisma.staffReset.createMany({data:[{email,...data}],skipDuplicates:true})).count)return;
  if(!await sendHospitalReset(address,token)){
    await prisma.staffReset.deleteMany({where:{email,digest:data.digest}});
    console.error("Hospital reset mail was not accepted");
  }
}

export async function redeemHospital(token:string,password:string){
  if(!/^hospital[.][A-Za-z0-9_-]{43}$/.test(token))return false;
  const valid=()=>({digest:digest(token),email:{startsWith:prefix},issuedAt:{gt:new Date(Date.now()-1800000)}});
  const grant=await prisma.staffReset.findFirst({where:valid()});
  if(!grant)return false;
  const email=grant.email.slice(prefix.length);
  const passwordHash=await hashPassword(password);
  const badge=await prisma.$transaction(async tx=>{
    if(!(await tx.staffReset.deleteMany({where:valid()})).count)return null;
    const current=await target(tx,email);
    if(!current||current.version!==grant.version)return null;
    const {user}=current;
    const result=await tx.user.updateMany({
      where:{...hospitalLoginFilter(email),id:user.id,hospitalId:user.hospitalId,
        accountType:user.accountType,passwordHash:user.passwordHash},
      data:{passwordHash,passwordChangedAt:new Date()}
    });
    return result.count===1?user.badgeNumber:null;
  },{isolationLevel:"Serializable"});
  if(badge===null)return false;
  clearLoginAttempts(email);
  clearLoginAttempts(badge);
  return true;
}
