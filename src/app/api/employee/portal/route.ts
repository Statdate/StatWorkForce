import {newFileId,seal,unseal} from "@/lib/file-vault";
import {mobileOwner} from "@/lib/mobile-owner";
import {getEmployee} from "@/lib/data/employee";
import {shift} from "@/lib/shift-time";
import {randomUUID,randomBytes} from "node:crypto";
import { getApiUser,isAgencyAdmin } from "@/lib/dal";
import { isStaff,staffId,team } from "@/lib/agency-scope";
import { ownerEmail } from "@/lib/agency-owner";
import { prisma } from "@/lib/prisma";
import { detectFile } from "@/app/actions/credentials";
import { dateFromInput,documentKinds,expenseCategories,expenseCents,nextStatuses,preferredShifts,rnSelfAssessment,statusLabels,supportCategories,workTypes } from "@/lib/employee-portal";
import { latestRevision,skills,specialties } from "@/lib/skills";
import { revalidatePath } from "next/cache";

const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
const error=(message:string,status=400)=>json({error:message},status);
const maxFile=10*1024*1024;
const archiveScope={hospitalId:staffId,accountType:"WORKER" as const};
const scope=(id:string,admin:boolean)=>admin?{worker:archiveScope}:{workerId:id};
function download(data:Uint8Array,mime:string,name:string){
  return new Response(new Uint8Array(data),{headers:{"Content-Type":mime,"Content-Disposition":'attachment; filename="'+name+'"',"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Content-Security-Policy":"sandbox"}});
}
export async function GET(request:Request){
  const user=request.headers.has("authorization")?(await mobileOwner()??await getEmployee()):await getApiUser();
  if(!user)return error("Sign in.",401);
  const admin=isAgencyAdmin(user);
  if(!admin&&!(user.accountType==="WORKER"&&isStaff(user.hospitalId)))return error("Not available.",403);
  const params=new URL(request.url).searchParams;
  const doc=params.get("document"),receipt=params.get("receipt");
  if(doc){
    const row=await prisma.employeePortalDocument.findFirst({where:{id:doc,...(admin?{}:{archivedAt:null}),...scope(user.id,admin)},select:{workerId:true,data:true,documentDate:true}});
    return row?download(unseal("document",row.workerId,doc,"application/pdf",row.data),"application/pdf","stat-workforce-"+row.documentDate.toISOString().slice(0,10)+".pdf"):error("Document unavailable.",404);
  }
  if(receipt){
    const row=await prisma.employeePortalRequest.findFirst({where:{id:receipt,...scope(user.id,admin)},select:{workerId:true,receipt:true,receiptMime:true}});
    const ext:Record<string,string>={"application/pdf":"pdf","image/png":"png","image/jpeg":"jpg","image/webp":"webp","image/heic":"heic"};
    return row?.receipt&&row.receiptMime&&ext[row.receiptMime]?download(unseal("receipt",row.workerId,receipt,row.receiptMime,row.receipt),row.receiptMime,"receipt."+ext[row.receiptMime]):error("Receipt unavailable.",404);
  }
  if(params.get("summary")==="1"&&request.headers.has("authorization")){
    const where=admin?{worker:team(false)}:{workerId:user.id};
    const requests=await prisma.employeePortalRequest.findMany({where,orderBy:{updatedAt:"desc"},
      select:{id:true,kind:true,category:true,subject:true,details:true,status:true,reviewNote:true,updatedAt:true,
        receiptMime:true,amountCents:true,expenseDate:true,assignmentId:true,worker:{select:{firstName:true,lastName:true}}}});
    const documents=await prisma.employeePortalDocument.findMany({where:{...where,archivedAt:null},orderBy:{documentDate:"desc"},
      select:{id:true,title:true,documentDate:true,kind:true,workerId:true}});
    const assignments=await prisma.agencyResponse.findMany({where:admin?{worker:team(false),requestId:{in:requests.flatMap(r=>r.assignmentId?[r.assignmentId]:[])}}:
      {workerId:user.id,acceptedAt:{not:null},matchedAt:{not:null},declinedAt:null},select:{requestId:true,request:{select:{startsAt:true,endsAt:true,unit:true,client:{select:{facilityName:true}}}}}});
    const options=Array.from(new Map(assignments.map(({requestId,request:r})=>[requestId,r.client.facilityName+" · "+r.unit+" · "+shift(r)])).entries());
    const profile=admin?null:await prisma.user.findUnique({where:{id:user.id},select:{referralCode:true,portalPreferences:true,nurseType:true,assessments:{where:{closedAt:null},select:{specialty:true}}}});
    const catalog=profile?.nurseType==="RN"?Object.entries(specialties).filter(([code])=>rnSelfAssessment(code)&&!profile.assessments.some(a=>a.specialty===code)):[];
    const referralScope=admin?{worker:team(false)}:{workerId:user.id};
    const [applications,activated,preferencesByWorker]=await Promise.all([
      prisma.employeeReferral.count({where:referralScope}),
      prisma.employeeReferral.count({where:{...referralScope,activatedAt:{not:null}}}),
      admin?prisma.user.findMany({where:team(false),select:{id:true,portalPreferences:true}}):[]
    ]);
    return json({referral:{code:profile?.referralCode,applications,activated},preferencesByWorker,catalog,documents,options,documentKinds,preferredShifts,workTypes,preferences:profile?.portalPreferences,
      supportCategories,expenseCategories,submissionKey:randomUUID(),statusLabels,
      requests:requests.map(({worker,...r})=>({...r,name:worker.firstName+" "+worker.lastName,next:admin?nextStatuses(r.kind,r.status):[]}))});
  }
  return error("Not found.",404);
}

async function attachment(form:FormData,pdfOnly:boolean){
  const file=form.get("file");
  if(!(file instanceof File)||!file.name||file.size<5||file.size>maxFile)return null;
  const bytes=new Uint8Array(await file.arrayBuffer()),mime=detectFile(bytes);
  if(!mime||(pdfOnly&&mime!=="application/pdf"))return null;
  if(mime==="application/pdf"&&!(await file.slice(-1024).text()).trimEnd().endsWith("%%EOF"))return null;
  return {bytes,mime};
}
export async function POST(request:Request){
  const user=request.headers.has("authorization")?(await mobileOwner()??await getEmployee()):await getApiUser();
  if(!user)return error("Sign in again.",401);
  const admin=isAgencyAdmin(user),staff=user.accountType==="WORKER"&&isStaff(user.hospitalId);
  if(!admin&&!staff)return error("Not available.",403);
  const site=request.headers.get("sec-fetch-site");
  if(request.headers.get("x-employee-portal")!=="1"||(site&&site!=="same-origin"&&site!=="none"))return error("Invalid request origin.",403);
  if(Number(request.headers.get("content-length"))>maxFile+512*1024)return error("Maximum attachment size is 10 MB.",413);
  try{
    const f=await request.formData(),v=(k:string)=>typeof f.get(k)==="string"?String(f.get(k)).trim():"";
    const op=v("action");
    if(staff&&op==="referral"){
      await prisma.user.updateMany({where:{id:user.id,referralCode:null},data:{referralCode:randomBytes(12).toString("hex")}});
    }else if(staff&&op==="request"){
      const key=v("submissionKey"),kind=v("kind"),category=v("category"),subject=v("subject"),details=v("details");
      if(!/^[a-f0-9-]{36}$/.test(key)||!subject||subject.length>120||!details||details.length>3000)return error("Enter a subject and a short description.");
      const submissionKey=user.id+":"+key;
      if(await prisma.employeePortalRequest.findUnique({where:{submissionKey},select:{id:true}}))return json({ok:true});
      const reimbursement=kind==="REIMBURSEMENT";
      if(!reimbursement&&kind!=="SUPPORT")return error("Choose a request type.");
      if(!(reimbursement?expenseCategories:supportCategories).some(c=>c===category))return error("Choose a category.");
      const requestId=newFileId();
      let amountCents:number|null=null,expenseDate:Date|null=null,assignmentId:string|null=null,receipt:Uint8Array<ArrayBuffer>|null=null,receiptMime:string|null=null;
      if(reimbursement){
        amountCents=expenseCents(v("amount"));expenseDate=dateFromInput(v("date"));assignmentId=v("assignment");
        if(!amountCents||!expenseDate||expenseDate>new Date()||!assignmentId)return error("Check amount, date and assignment.");
        if(!await prisma.agencyResponse.findFirst({where:{workerId:user.id,requestId:assignmentId,acceptedAt:{not:null},matchedAt:{not:null},declinedAt:null},select:{workerId:true}}))return error("Choose one of your accepted assignments.");
        const file=await attachment(f,false);if(!file)return error("Attach a valid PDF or image receipt up to 10 MB.");
        receipt=seal("receipt",user.id,requestId,file.mime,file.bytes);receiptMime=file.mime;
      }
      await prisma.$transaction(async tx=>{
        const [created]=await tx.employeePortalRequest.createManyAndReturn({skipDuplicates:true,select:{id:true},data:[{id:requestId,workerId:user.id,submissionKey,kind,category,subject,details,assignmentId,amountCents,expenseDate,receipt,receiptMime}]});
        if(created){
          const portalId=created.id;
          const email=ownerEmail();
          const owner=email?await tx.user.findFirst({where:{email:{equals:email,mode:"insensitive"},isActive:true,accountType:"ADMIN"},select:{id:true}}):null;
          if(owner)await tx.notification.create({data:{userId:owner.id,type:"GENERAL",payload:{portalId},title:reimbursement?"Expense request received":"Employee help request received",body:user.firstName+" "+user.lastName+" submitted a request. Review it in Employee portal."}});
        }
      });
    }else if(staff&&op==="preferences"){
      const location=v("location"),workType=v("workType"),shift=v("shift");
      if(location.length>180||!workTypes.some(x=>x===workType)||!preferredShifts.some(x=>x===shift))return error("Check your work preferences.");
      await prisma.user.update({where:{id:user.id},data:{portalPreferences:{location,workType,shift},...(v("keepAlerts")==="yes"?{}:{pushRegistry:v("pushRegistry")==="yes",pushTravel:v("pushTravel")==="yes"})}});
    }else if(staff&&op==="assessment"){
      const code=v("code");
      const worker=await prisma.user.findUnique({where:{id:user.id},select:{nurseType:true}});
      if(worker?.nurseType!=="RN"||!rnSelfAssessment(code)||!Object.hasOwn(specialties,code))return error("Choose an available nursing assessment.");
      if(!await prisma.skillAssessment.findFirst({where:{workerId:user.id,specialty:code,closedAt:null},select:{id:true}})){
        const revision=latestRevision(code);
        await prisma.skillAssessment.createMany({skipDuplicates:true,data:[{workerId:user.id,specialty:code,revision,ratings:skills(code,revision).map(()=>-1),currentKey:user.id+":"+code,assignedBy:user.id}]});
      }
    }else if(admin&&op==="review"){
      const id=v("id"),status=v("status"),note=v("note"),version=v("version");
      const row=await prisma.employeePortalRequest.findFirst({where:{id,worker:team(false)},select:{workerId:true,kind:true,status:true,updatedAt:true}});
      if(!row||row.updatedAt.toISOString()!==version||!nextStatuses(row.kind,row.status).includes(status)||note.length>1500)return error("Request changed or status is invalid. Refresh and try again.",409);
      if((status==="DECLINED"||status==="PAID")&&!note)return error("Add the reason or payment reference.");
      const updated=await prisma.$transaction(async tx=>{
        const result=await tx.employeePortalRequest.updateMany({where:{id,updatedAt:row.updatedAt,worker:team(false)},data:{status,reviewNote:note||null,reviewedBy:user.id}});
        if(result.count)await tx.notification.create({data:{userId:row.workerId,type:"GENERAL",payload:{portalId:id},title:"Your "+(row.kind==="SUPPORT"?"help":"expense")+" request was updated",body:statusLabels[status]+". Open your employee portal for details."}});
        return result.count;
      });
      if(!updated)return error("Request changed. Refresh and try again.",409);
    }else if(admin&&op==="publish"){
      const workerId=v("workerId"),kind=v("kind"),title=v("title"),documentDate=dateFromInput(v("date"));
      if(!title||title.length>120||!documentDate||!Object.hasOwn(documentKinds,kind))return error("Check document type, title and date.");
      if(!await prisma.user.findFirst({where:{...team(false),id:workerId},select:{id:true}}))return error("Choose active agency staff.");
      const file=await attachment(f,true);if(!file)return error("Select a valid PDF up to 10 MB.");
      await prisma.$transaction(async tx=>{
        const id=newFileId();
        const doc=await tx.employeePortalDocument.create({data:{id,workerId,kind,title,documentDate,data:seal("document",workerId,id,"application/pdf",file.bytes),publishedBy:user.id},select:{id:true}});
        await tx.notification.create({data:{userId:workerId,type:"GENERAL",payload:{portalId:doc.id,kind},title:"New employee document",body:"A document is available in your employee portal."}});
      });
    }else if(admin&&op==="archive"){
      const result=await prisma.employeePortalDocument.updateMany({where:{id:v("id"),worker:team(false),archivedAt:null},data:{archivedAt:new Date()}});
      if(!result.count)return error("Document already archived or unavailable.",409);
    }else return error("Not permitted.",403);
    for(const path of ["/worker","/worker/skills","/worker/portal","/admin/employee-portal","/admin"])revalidatePath(path,path==="/worker/portal"?"layout":"page");
    return json({ok:true});
  }catch{
    return error("Could not confirm the change. Refresh and check before trying again.",500);
  }
}
