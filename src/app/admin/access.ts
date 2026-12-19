"use server";

import {z} from "zod";
import {ownerEmail} from "@/lib/agency-owner";
import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireAgencyAdmin } from "@/lib/dal";
import { hashPassword } from "@/lib/password";
import { prisma } from "@/lib/prisma";
import { value } from "@/lib/agency";

type Result = { message: string; logins?: { name: string; identifier: string; password: string }[] } | undefined;

export async function issueAccess(_state: Result, form: FormData): Promise<Result> {
  await requireAgencyAdmin();
  const kind = value(form,"kind");
  const email=value(form,"email").toLowerCase();
  if(!["hospital","link"].includes(kind)||email.length>254||!z.email().safeParse(email).success)
    return {message:"Enter a valid hospital login email."};
  const client=await prisma.agencyHospital.findFirst({
    where:{id:value(form,"client"),archivedAt:null,isDemo:false,status:{not:"INACTIVE"}}
  });
  const conflict={message:"This email is already in use. Choose a unique hospital email."};
  if(!client)return {message:"Check the hospital status."};
  if(email===ownerEmail()||await prisma.user.findFirst({where:{email:{equals:email,mode:"insensitive"}},select:{id:true}})
    ||await prisma.staffEnrollment.findUnique({where:{email},select:{id:true}}))return conflict;
  try{
    if(kind==="link"&&client.portalHospitalId){
      const linked=await prisma.user.updateMany({
        where:{id:value(form,"account"),hospitalId:client.portalHospitalId,email:null,isActive:true,accountType:"MANAGER",
          hospital:{agencyClient:{is:{id:client.id,isDemo:false,archivedAt:null,status:{not:"INACTIVE"}}}}},
        data:{email}
      });
      revalidatePath("/admin/hospitals");
      return {message:linked.count?"Login email saved. The existing password still works.":"Refresh the hospital account."};
    }
    if(kind!=="hospital"||client.portalHospitalId)return {message:"Check the existing portal account."};
    const password=randomBytes(18).toString("base64url"),passwordHash=await hashPassword(password);
    const name=client.facilityName;
    await prisma.agencyHospital.update({
      where:{id:client.id,AND:[{portalHospitalId:null}],archivedAt:null,isDemo:false,status:{not:"INACTIVE"}},
      data:{portalHospital:{create:{name,users:{create:{firstName:"Staffing",lastName:"Coordinator",accountType:"MANAGER",
        email,badgeNumber:"SW-H-"+randomBytes(5).toString("hex").toUpperCase(),passwordHash}}}}}
    });
    return {message:"Save this password now. It appears only once. Ask the recipient to change it at sign-in.",logins:[{identifier:email,name,password}]};
  }catch(error){
    if(error instanceof Error && "code" in error && error.code==="P2002")return conflict;
    return {message:"Couldn’t confirm access. Refresh the hospital record before retrying."};
  }
}
