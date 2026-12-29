import {z} from "zod";
import {getApiUser,isAgencyAdmin} from "@/lib/dal";
import {mobileOwner} from "@/lib/mobile-owner";
import {getEmployee} from "@/lib/data/employee";
import {isStaff} from "@/lib/agency-scope";
import {prisma} from "@/lib/prisma";
import {onboardingForUser,ReviewError} from "@/lib/data/onboarding";

const body=z.object({step:z.string().min(1).max(32),action:z.string().min(1).max(24),
  version:z.string().length(64),due:z.union([z.iso.date(),z.literal("")]).optional()}).strict();
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"Content-Type, Authorization, x-onboarding","Access-Control-Allow-Methods":"GET, POST, OPTIONS"};
export function OPTIONS(){return new Response(null,{status:204,headers:cors});}
const json=(value:unknown,status=200)=>Response.json(value,{status,headers:{...cors,"Cache-Control":"private, no-store"}});
async function handle(req:Request){
  if(req.headers.has("authorization")&&!/^Bearer [^ ]+$/.test(req.headers.get("authorization")??""))return json({error:"Invalid session."},401);
  const user=req.headers.has("authorization")?(await mobileOwner()??await getEmployee()):await getApiUser();
  if(!user)return json({error:"Sign in again."},401);
  const admin=isAgencyAdmin(user);
  const q=new URL(req.url).searchParams;
  if(!admin&&(user.accountType!=="WORKER"||!isStaff(user.hospitalId)||q.has("worker")))return json({error:"Unavailable."},403);
  const worker=admin?q.get("worker"):user.id;
  if(!worker)return json({error:"Choose a worker."},400);
  let command:z.infer<typeof body>|undefined;
  if(req.method==="POST"){
    const site=req.headers.get("sec-fetch-site");
    if(req.headers.get("x-onboarding")!=="1"||(!req.headers.has("authorization")&&site&&site!=="same-origin"&&site!=="none"))return json({error:"Invalid origin."},403);
    const parsed=body.safeParse(await req.json().catch(()=>null));
    if(!parsed.success)return json({error:"Check the action and date (YYYY-MM-DD)."},400);
    command=parsed.data;
  }
  try{
    const view=await prisma.$transaction(tx=>onboardingForUser(tx,{id:user.id,admin},worker,q.get("order")??"",command),
      {isolationLevel:"Serializable"});
    return json(view);
  }catch(e){
    if(e instanceof ReviewError)return json({error:e.message},409);
    if(e&&typeof e==="object"&&"code" in e&&e.code==="P2034")return json({error:"Another review was saved. Refresh and retry."},409);
    throw e;
  }
}
export {handle as GET,handle as POST};
