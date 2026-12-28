import {duplicateTag,newFileId,seal,unseal} from "@/lib/file-vault";
import { revalidatePath } from "next/cache";
import { getApiUser, isAgencyAdmin } from "@/lib/dal";
import { team } from "@/lib/agency-scope";
import { prisma } from "@/lib/prisma";
import { changeCredentialForUser, detectFile } from "@/app/actions/credentials";
import { checkName, checkSelect } from "@/lib/check-catalog";

type Context = { params: Promise<{id:string}> };
const fail = (error:string,status=400)=>Response.json({error},{status});

export async function GET(request:Request,{params}:Context) {
  const owner=await getApiUser();
  if(!owner||!isAgencyAdmin(owner))return fail("Agency admin access required.",403);
  const {id:workerId}=await params;
  const id=new URL(request.url).searchParams.get("file");
  if(!id)return fail("Select a file.");
  const file=await prisma.staffDocument.findFirst({
    where:{id,workerId,worker:team(false),removedAt:null},select:{mime:true,data:true}
  });
  if(!file)return fail("File unavailable.",404);
  const ext=file.mime==="application/pdf"?"pdf":file.mime.split("/")[1];
  return new Response(unseal("staff",workerId,id,file.mime,file.data),{headers:{
    "Content-Type":file.mime,"Cache-Control":"private, no-store",
    "Content-Disposition":(ext==="heic"?"attachment":"inline")+'; filename="staff-document.'+ext+'"',
    "Content-Security-Policy":"sandbox; default-src 'none'; frame-ancestors 'none'",
    "X-Content-Type-Options":"nosniff"
  }});
}

export async function POST(request:Request,{params}:Context) {
  const owner=await getApiUser();
  if(!owner||!isAgencyAdmin(owner)||request.headers.get("x-staff-document")!=="1"||
    (request.headers.has("sec-fetch-site")&&request.headers.get("sec-fetch-site")!=="same-origin"))
    return fail("Agency admin access required.",403);
  if(Number(request.headers.get("content-length"))>11*1024*1024)return fail("Choose a file up to 10 MB.",413);
  const {id:workerId}=await params;
  const worker=await prisma.user.findFirst({where:{id:workerId,...team(false)},select:{id:true,accountType:true}});
  if(!worker)return fail("Active employee unavailable.",404);
  const form=await request.formData().catch(()=>null);
  if(!form)return fail("Choose a document.");
  const value=(key:string)=>String(form.get(key)??"").trim();
  const target=value("target");
  if(target==="archive"){
    const result=await prisma.staffDocument.updateMany({where:{id:value("document"),workerId,removedAt:null},
      data:{removedBy:owner.id,removedAt:new Date()}});
    if(!result.count)return fail("File unavailable.",404);
  }else{
    const file=form.get("file");
    if(!(file instanceof File)||!file.name||!file.size||file.size>10*1024*1024)return fail("Choose a nonempty document up to 10 MB.");
    if(target==="credential"){
      const id=value("id");
      if(id){
        const existing=await prisma.credential.findFirst({where:{id,userId:workerId,deletedAt:null},
          select:{type:true,customName:true,updatedAt:true}});
        if(!existing||existing.updatedAt.toISOString()!==value("version"))return fail("Credential changed. Refresh and try again.",409);
        form.set("type",existing.type);
        form.set("customName",existing.customName??"");
      }
      form.set("op",id?"edit":"create");
      const error=await changeCredentialForUser(worker,form,owner.id);
      if(error)return fail(error);
    }else if(target==="private"){
      const checkId=value("check")||null;
      const check=checkId?await prisma.agencyCheck.findFirst({where:{id:checkId,workerId,active:true},select:checkSelect}):null;
      if(checkId&&!check)return fail("Requirement unavailable.");
      const label=check?checkName(check):value("label");
      if(!label||(!check&&label.length>100))return fail("Enter a short document name.");
      const data=new Uint8Array(await file.arrayBuffer());
      const mime=detectFile(data);
      if(!mime)return fail("Choose a PDF, JPEG, PNG, WebP or HEIC image.");
      const saved=await prisma.$transaction(async tx=>{
        await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${workerId} FOR UPDATE`;
        const [duplicate]=await tx.$queryRaw<{id:string}[]>`SELECT id FROM "StaffDocument" WHERE "workerId"=${workerId} AND "removedAt" IS NULL AND substring(data from 9 for 32)=${duplicateTag(workerId,data)} LIMIT 1`;
        if(duplicate)return false;
        const fileId=newFileId();
        await tx.staffDocument.create({data:{id:fileId,workerId,checkId,label,mime,data:seal("staff",workerId,fileId,mime,data),uploadedBy:owner.id},select:{id:true}});
        return true;
      });
      if(!saved)return fail("This file is already in the private folder.",409);
    }else return fail("Select a destination.");
  }
  for(const path of ["/admin/staff/"+workerId,"/admin/staff","/admin","/worker","/worker/credentials"])revalidatePath(path);
  return Response.json({ok:true});
}
