import { getEmployee } from "@/lib/data/employee";
import { punchForUser } from "@/lib/data/agency-clock";
import { corsJson,corsOptionsResponse } from "@/lib/cors";
import { revalidatePath } from "next/cache";

export async function POST(req:Request){
  const user=await getEmployee();
  if(!user)return corsJson({error:"Sign in again."},{status:401});
  const error=await punchForUser(user.id,await req.json().catch(()=>null));
  if(error)return corsJson({error},{status:409});
  revalidatePath("/admin/timecards");
  return corsJson({ok:true});
}
export const OPTIONS=corsOptionsResponse;
