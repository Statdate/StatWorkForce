import {saveSpecialtiesFor} from "@/lib/data/specialties";
import {z} from "zod";
import {revalidatePath} from "next/cache";
import {corsJson,corsOptionsResponse} from "@/lib/cors";
import {getEmployee} from "@/lib/data/employee";
import {mobileOwner} from "@/lib/mobile-owner";
import {setDeadlinesFor} from "@/lib/data/deadlines";
import {submitLateFor,reviewLateFor} from "@/lib/data/late-punch";
import {applyCheck} from "@/lib/data/checks";

const json=(data:unknown,status=200)=>corsJson(data,{status,headers:{"Cache-Control":"no-store"}});
const id=z.string().min(1).max(120);
const time=z.string().max(20).optional();
const command=z.discriminatedUnion("action",[
  z.strictObject({action:z.literal("specialties"),original:z.array(id).max(100),selected:z.array(id).min(1).max(100)}),
  z.strictObject({action:z.literal("late"),requestId:id,reason:z.string().trim().min(1).max(600),clockIn:time,mealStart:time,mealEnd:time,clockOut:time}),
  z.strictObject({action:z.literal("reviewLate"),id,approve:z.boolean(),verified:z.boolean().optional()}),
  z.strictObject({action:z.literal("onboarding"),worker:id}),
  z.strictObject({action:z.literal("deadlines"),worker:id,due:z.iso.date().nullable(),items:z.array(z.strictObject({id:z.string().max(300),due:z.string().max(10)})).min(1).max(500)})
]);
export async function POST(req:Request){
  const input=command.safeParse(await req.json().catch(()=>null));
  if(!input.success)return json({error:"Check the selected items, reason and dates."},400);
  const body=input.data;
  try{
    if(body.action==="late"||body.action==="specialties"){
      const staff=await getEmployee();
      if(!staff)return json({error:"Employee sign-in required."},401);
      const form=new FormData();
      if(body.action==="specialties"){
        form.set("original",JSON.stringify(body.original));
        for(const name of body.selected)form.append("specialty",name);
        const result=await saveSpecialtiesFor(staff.id,form);
        return result?json(result,409):json({message:"Specialties saved. Check Skills for new assessments."});
      }
      for(const [key,value] of Object.entries(body))if(value)form.set(key,value);
      const result=await submitLateFor(staff.id,body.requestId,form);
      return result?json(result,409):json({message:"Sent for review."});
    }
    const owner=await mobileOwner();
    if(!owner)return json({error:"Owner sign-in required."},401);
    if(body.action==="reviewLate"){
      const result=await reviewLateFor(owner,body.id,body.approve,body.verified);
      return result?json(result,409):json({message:body.approve?"Approved.":"Declined."});
    }
    if(body.action==="deadlines"){
      const message=await setDeadlinesFor(owner,body.worker,body.items,body.due);
      return message.startsWith("Deadlines ")?json({message}):json({error:message},409);
    }
    const form=new FormData();
    form.set("worker",body.worker);
    form.set("action","onboarding");
    const message=await applyCheck(owner,form);
    if(!message.startsWith("Onboarding")&&!message.startsWith("No new"))return json({error:message},409);
    for(const path of ["/admin/staff/"+body.worker,"/admin/staff","/worker","/worker/credentials"])revalidatePath(path);
    return json({message});
  }catch{return json({error:"Refresh and check for changes before retrying."},409);}
}
export const OPTIONS=corsOptionsResponse;
