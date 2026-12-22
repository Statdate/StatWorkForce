import {notificationTarget} from "@/lib/notification-target";
import {staffTasks} from "@/lib/data/deadlines";
import {services} from "@/lib/agency";
import {localDate} from "@/lib/shift-time";
import { betaRequest } from "@/lib/private-beta";
import { timecards } from "@/lib/data/agency-clock";
import { after } from "next/server";
import { z } from "zod";
import { corsJson, corsOptionsResponse } from "@/lib/cors";
import { getEmployee,employeeJobs,employeeProfile,employeeSkills,employeeChecklist } from "@/lib/data/employee";
import { decideOfferForUser, respondForUser } from "@/lib/data/agency-responses";
import { mobileSkillSubmissionSchema } from "@/lib/mobile-skill-protocol";
import { saveSkillsForUser } from "@/lib/data/agency-skills";
import { dispatchShiftNotices } from "@/lib/staff-mail";
import { getCredentialsForUser } from "@/lib/data/worker";
import { changeCredentialForUser } from "@/app/actions/credentials";
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";

const response=(data:unknown,status=200)=>corsJson(data,{status,headers:{"Cache-Control":"no-store"}});
const refresh=()=>{for(const p of ["/worker","/worker/credentials","/worker/skills","/admin","/admin/staff"])revalidatePath(p);};
export async function GET(request:Request){
  const beta=await betaRequest(request,"employee");
  if(beta)return beta;
  const user=await getEmployee();
  if(!user)return response({error:"Sign in with your employee account."},401);
  const [profile,jobs,skills,credentials,checklist,notifications]=await Promise.all([employeeProfile(user.id),employeeJobs(user.id),employeeSkills(user.id),getCredentialsForUser(user.id),employeeChecklist(user.id),prisma.notification.findMany({where:{userId:user.id},orderBy:{sentAt:"desc"},take:50,select:{id:true,title:true,body:true,sentAt:true,type:true,payload:true}})]);
  return response({services,tasks:await staffTasks(user.id),today:localDate(new Date()),profile,jobs,skills,credentials,checklist,cards:await timecards(user.id),notifications:notifications.map(({payload,...n})=>{
    const meta=payload&&typeof payload==="object"&&!Array.isArray(payload)?payload:{};
    const {section,record}=notificationTarget({...n,payload});
    return {...n,section,record,requestId:typeof meta.requestId==="string"?meta.requestId:null,credentialId:typeof meta.credentialId==="string"?meta.credentialId:null};
  })});
}
const requestSchema=z.discriminatedUnion("action",[
  z.object({action:z.literal("profile"),phone:z.string().trim().max(40),pushRegistry:z.boolean(),pushTravel:z.boolean()}),
  z.object({action:z.literal("interest"),id:z.string().min(1).max(100),withdraw:z.boolean()}),
  z.object({action:z.literal("offer"),id:z.string().min(1).max(100),offer:z.iso.datetime(),decision:z.enum(["accept","decline"])}),
  mobileSkillSubmissionSchema,
]);
export async function POST(request:Request){
  const beta=await betaRequest(request,"employee");
  if(beta)return beta;
  const user=await getEmployee();
  if(!user)return response({error:"Sign in with your employee account."},401);
  try{
    if(request.headers.get("content-type")?.includes("multipart/form-data")){
      if(Number(request.headers.get("content-length"))>11*1024*1024)return response({error:"Choose a document up to 10 MB."},413);
      const form=await request.formData();
      const file=form.get("file");
      if(file instanceof File&&file.name){
        if(file.size>10*1024*1024||!file.name.toLowerCase().endsWith(".pdf")||await file.slice(0,5).text()!=="%PDF-"||!(await file.slice(-1024).text()).trimEnd().endsWith("%%EOF"))return response({error:"Select a PDF up to 10 MB or convert a photo first."},400);
      }else if(form.get("op")==="create")return response({error:"Attach a PDF."},400);
      const error=await changeCredentialForUser(user,form);
      if(error)return response({error},400);
      refresh();return response({ok:true});
    }
    const parsed=requestSchema.safeParse(await request.json().catch(()=>null));
    if(!parsed.success)return response({error:"Check your information and try again."},400);
    const body=parsed.data;
    if(body.action==="profile"){
      const {action:_,...data}=body;void _;
      await prisma.user.update({where:{id:user.id},data});refresh();return response({ok:true});
    }
    if(body.action==="skills"){
      const result=await saveSkillsForUser(user,body,body.ratingProtocol!=="canonical");
      if("error" in result)return response(result,409);
      refresh();return response(result);
    }
    const form=new FormData();form.set("id",body.id);
    if(body.action==="offer"){
      form.set("offer",body.offer);form.set("decision",body.decision);
      const message=await decideOfferForUser(user,form);
      after(dispatchShiftNotices);refresh();return response({message});
    }
    if(body.withdraw)form.set("withdraw","1");
    const message=await respondForUser(user,form);
    refresh();return response({message});
  }catch(e){
    if(e instanceof Error && "code" in e && ["P2034","P2002"].includes(String(e.code)))return response({error:"This record changed. Refresh and try again."},409);
    return response({error:"Could not save. Please try again."},500);
  }
}
export const OPTIONS=corsOptionsResponse;
