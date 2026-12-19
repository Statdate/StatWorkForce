"use server";

import {after} from "next/server";
import {z} from "zod";
import {deliverHospitalReset,redeemHospital} from "@/lib/hospital-reset";
import {validateNewPassword} from "@/lib/password";

export async function requestHospitalReset(_:string,data:FormData){
  const email=String(data.get("email")??"").trim().toLowerCase();
  if(email.length>254||!z.email().safeParse(email).success)return "Enter a valid email.";
  after(async()=>{
    try{await deliverHospitalReset(email);}
    catch{console.error("Hospital reset delivery failed");}
  });
  return "If this email matches an active hospital account, a link will arrive shortly. Check spam and use the newest link within 30 minutes. Wait two minutes before retrying.";
}

export async function resetHospital(_:string,data:FormData){
  const next=validateNewPassword(data);
  if(!next.password)return next.error??"Check your new password.";
  const ok=await redeemHospital(String(data.get("token")),next.password).catch(()=>false);
  return ok?"saved":"This link is invalid or expired. Request a new link from Hospitals sign-in.";
}
