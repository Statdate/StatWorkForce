import { betaLogin } from "@/lib/private-beta";
import { authenticateUser } from "@/lib/auth";
import { isOwner, ownerEmail } from "@/lib/agency-owner";
import { ownerToken, createMobileToken } from "@/lib/session";
import { corsJson, corsOptionsResponse } from "@/lib/cors";
import { staffId } from "@/lib/agency-scope";
import { z } from "zod";

export async function POST(request:Request) {
  const fields=z.object({email:z.email().trim().max(254),password:z.string().min(1).max(512)}).safeParse(await request.json().catch(()=>null));
  if (!fields.success) return corsJson({error:"Enter your email and password."},{status:400});
  const beta=betaLogin(fields.data.email,fields.data.password);
  if(beta)return beta;
  const result=await authenticateUser(fields.data.email,fields.data.password,fields.data.email.toLowerCase()===ownerEmail()?"agency":"staff");
  if(!result.ok){
    if(result.reason==="locked")return corsJson({error:"Too many attempts. Try again later."},{status:429});
    if(result.reason==="pending")return corsJson({error:result.invited?"Check your invitation email to activate your account before signing in.":"Application received. Stat Workforce will email you after review."},{status:403});
    return corsJson({error:"Incorrect email or password."},{status:401});
  }
  const u=result.user;
  if(isOwner(u))return corsJson({token:await ownerToken(u.id,u.passwordChangedAt),user:{id:u.id,firstName:u.firstName,lastName:u.lastName,accountType:u.accountType}},{headers:{"Cache-Control":"no-store"}});
  if(u.hospitalId!==staffId || u.accountType!=="WORKER")return corsJson({error:"An active Stat Workforce employee account is required."},{status:403});
  return corsJson({token:await createMobileToken(u.id,u.accountType,u.passwordChangedAt),user:{id:u.id,firstName:u.firstName,lastName:u.lastName,accountType:u.accountType}},{headers:{"Cache-Control":"no-store"}});
}
export const OPTIONS=corsOptionsResponse;
