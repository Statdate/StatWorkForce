import { betaRequest } from "@/lib/private-beta";
import { mobileOwner } from "@/lib/mobile-owner";
import { getEmployee } from "@/lib/data/employee";
import { corsJson,corsOptionsResponse } from "@/lib/cors";
export async function GET(request:Request){
  const beta=await betaRequest(request,"identity");
  if(beta)return beta;
  const u=await getEmployee()??await mobileOwner();
  if(!u)return corsJson({error:"Please sign in again."},{status:401});
  return corsJson({id:u.id,firstName:u.firstName,lastName:u.lastName,accountType:u.accountType},{headers:{"Cache-Control":"no-store"}});
}
export const OPTIONS=corsOptionsResponse;
