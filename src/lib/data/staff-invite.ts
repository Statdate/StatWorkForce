import "server-only";
import {randomBytes,createHash} from "node:crypto";
import {z} from "zod";
import {revalidatePath} from "next/cache";
import {prisma} from "@/lib/prisma";
import {staffId,nurseTypes,services,value} from "@/lib/agency";
import {ownerEmail,isOwner} from "@/lib/agency-owner";
import {readPlan} from "@/lib/activation-skills";
import {sendInvitation} from "@/lib/staff-mail";
export const person=z.object({
  email:z.string().trim().toLowerCase().max(254).pipe(z.email()),
  firstName:z.string().trim().min(1).max(60),
  lastName:z.string().trim().min(1).max(60),
  nurseType:z.enum(nurseTypes),specialty:z.array(z.enum(services)).min(1).max(services.length),
}).transform(({specialty,...rest})=>{
  const [primary,...additionalSpecialties]=Array.from(new Set(specialty));
  return {...rest,specialty:primary,additionalSpecialties};
});
const digest=(token:string)=>createHash("sha256").update(token).digest("hex");
export const unavailable=async(email:string)=>email===ownerEmail() || !!await prisma.user.findFirst({
  where:{email:{equals:email,mode:"insensitive"}},select:{id:true}
});
export type Outcome={error?:string; message?:string; link?:string};

export async function inviteAsUser(actor:Parameters<typeof isOwner>[0],form:FormData,pendingOnly=false):Promise<Outcome>{
  if(!isOwner(actor))return {error:"Owner access required."};
  const id=value(form,"request");
  const workerId=value(form,"existing");
  const token=randomBytes(32).toString("base64url");
  const tokenHash=digest(token);
  const invitation={resetDigest:null,resetUntil:null,resetVersion:null,tokenHash,expiresAt:new Date(Date.now()+48*3600000),sentAt:null};
  const parsed=person.safeParse({...Object.fromEntries(form),specialty:form.getAll("specialty")});
  if(!workerId && !id && !form.has("specialty")) return {error:"Select at least one specialty."};
  if(!workerId && !id && !parsed.success) return {error:"Enter a first name, last name, valid email, staff type and specialty."};
  try {
    const record=id?await prisma.staffEnrollment.findUnique({where:{id}}):null;
    if(id && (!record || record.declinedAt || (pendingOnly && (record.workerId||!record.preference||record.tokenHash)))) return {error:"This invitation has changed. Refresh the page."};
    const existing=record?.workerId || (!id && workerId);
    const worker=existing?await prisma.user.findFirst({
      where:{id:existing,hospitalId:staffId,accountType:"WORKER",isActive:true,email:null},
      select:{firstName:true,lastName:true,nurseType:true,specialties:true}
    }):null;
    if(existing && !worker)return {error:"Check this staff record before inviting."};
    const email=record?.email ?? value(form,"email").toLowerCase();
    if(email.length>254 || !z.email().safeParse(email).success)return {error:"Enter a valid staff email."};
    if(await unavailable(email))return {error:"This email belongs to an existing account. Check the staff roster."};
    if(record){
      const result=await prisma.staffEnrollment.updateMany({
        where:{id,tokenHash:record.tokenHash,declinedAt:null},data:invitation
      });
      if(!result.count)return {error:"Someone already updated this invitation. Please refresh."};
    }else if(worker && workerId){
      const {firstName,lastName,nurseType,specialties}=worker;
      // Rotate the prior signup link so it cannot create a second staff account.
      const signup=await prisma.staffEnrollment.findUnique({where:{email}});
      if(signup){
        const linked=await prisma.staffEnrollment.updateMany({
          where:{id:signup.id,email,tokenHash:signup.tokenHash,workerId:null,declinedAt:null,
            preference:{not:null},nurseType,firstName:{equals:firstName,mode:"insensitive"},
            lastName:{equals:lastName,mode:"insensitive"}},
          data:{workerId,...invitation}
        });
        if(!linked.count)return {error:"Check the name, staff type and invitation under Applications & invitations."};
      }else await prisma.staffEnrollment.create({data:{workerId,firstName,lastName,nurseType,specialty:specialties[0]??"Other",additionalSpecialties:specialties.slice(1),email,...invitation}});
    }else{
      await prisma.staffEnrollment.create({data:{...parsed.data!,...invitation,skillPlan:readPlan(form)}});
    }
    const mode=worker?"migrate":record?.passwordHash?"confirm":"setup";
    const link="https://statworkforce.com/activate#"+mode+"."+token;
    const sent=await sendInvitation(email,link,mode);
    if(sent)await prisma.staffEnrollment.updateMany({where:{tokenHash},data:{sentAt:new Date()}});
    revalidatePath("/admin/staff");
    revalidatePath("/admin");
    return sent ? {message:"Gmail accepted the invitation for "+email+". The link expires in 48 hours."}
      : {message:"Invitation saved for "+email+". Email delivery wasn’t confirmed. Resend after checking Gmail or copy this private link for the recipient. It expires in 48 hours.",link};
  } catch(e){
    if(e instanceof Error && "code" in e && e.code==="P2002")return {error:"An application or invitation already exists for that email. Review it below."};
    return {error:"Couldn’t confirm the invitation. Check the list before retrying."};
  }
}
