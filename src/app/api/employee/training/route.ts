import {getApiUser} from "@/lib/dal";
import {isStaff} from "@/lib/agency-scope";
import {prisma} from "@/lib/prisma";
import {learningCourse,scoreLearning} from "@/lib/training-catalog";
import {localDate} from "@/lib/shift-time";
import {anniversary} from "@/lib/skills";
import {revalidatePath} from "next/cache";

const fail=(error:string,status=400)=>Response.json({error},{status});
export async function POST(req:Request){
  const user=await getApiUser();
  if(!user||user.accountType!=="WORKER"||!isStaff(user.hospitalId)||req.headers.get("x-learning-action")!=="1"||
     (req.headers.has("sec-fetch-site")&&req.headers.get("sec-fetch-site")!=="same-origin"))return fail("Employee access required.",403);
  if(Number(req.headers.get("content-length"))>11*1024*1024)return fail("File exceeds 10 MB.",413);
  const form=await req.formData().catch(()=>null);
  if(!form)return fail("Invalid request.");
  const id=String(form.get("check")??""),action=String(form.get("action")??"");
  const check=await prisma.agencyCheck.findFirst({where:{id,workerId:user.id,active:true,facilityId:null,scope:""}});
  const course=check&&learningCourse(check.key);
  if(!check||!course)return fail("Training assignment unavailable.",404);
  const now=new Date(),today=localDate(now);
  if(check.completedOn&&(!check.expires||check.expires.toISOString().slice(0,10)>=today))return fail("This training is already current.",409);
  if(action==="quiz"&&course.kind==="native"){
    const revision=Number(form.get("revision"));
    const answers=course.questions.map((_,i)=>{const v=form.get("answer"+i);return typeof v==="string"&&/^[0-9]+$/.test(v)?Number(v):-1;});
    const result=scoreLearning(course.key,revision,answers);
    if(!result||form.get("attest")!=="yes")return fail("Complete all questions and confirm your own work.");
    try{
      await prisma.$transaction(async tx=>{
        // Serialize concurrent attempts and recheck the current assignment.
        await tx.$queryRaw`SELECT id FROM "AgencyCheck" WHERE id = ${id} FOR UPDATE`;
        const fresh=await tx.agencyCheck.findFirst({where:{id,workerId:user.id,active:true,facilityId:null,scope:"",key:course.key}});
        if(!fresh||fresh.updatedAt.getTime()!==check.updatedAt.getTime())throw Error("Assignment changed.");
        await tx.learningAttempt.create({data:{checkId:id,revision,title:course.title,...result,completedAt:now}});
        if(result.passed)await tx.agencyCheck.update({where:{id},data:{completedOn:new Date(today),expires:anniversary(today),updatedBy:user.id}});
      });
    }catch{return fail("The assignment changed or the attempt could not be saved. Refresh before retrying.",409);}
    revalidatePath("/worker/training");revalidatePath("/worker/credentials");revalidatePath("/admin/staff/"+user.id);revalidatePath("/admin/staff/"+user.id+"/training");
    return Response.json({ok:true,passed:result.passed,score:Math.round(result.correct/result.total*100),message:result.passed?"Awareness module completed; its separate checklist item is updated.":"Review the material and try again. At least 80% is needed."});
  }
  if(action==="certificate"&&course.kind==="external"){
    const file=form.get("file");
    if(!(file instanceof File)||file.size<5||file.size>10*1024*1024)return fail("Choose a PDF certificate up to 10 MB.");
    const data=new Uint8Array(await file.arrayBuffer());
    if(new TextDecoder().decode(data.slice(0,5))!=="%PDF-")return fail("Only PDF certificates are accepted.");
    try{
      await prisma.$transaction(async tx=>{
        await tx.$queryRaw`SELECT id FROM "AgencyCheck" WHERE id = ${id} FOR UPDATE`;
        const fresh=await tx.agencyCheck.findFirst({where:{id,workerId:user.id,active:true,facilityId:null,scope:"",key:course.key}});
        if(!fresh||fresh.updatedAt.getTime()!==check.updatedAt.getTime())throw Error("Assignment changed.");
        if(await tx.staffDocument.findFirst({where:{workerId:user.id,checkId:id,data,removedAt:null},select:{id:true}}))return;
        if(await tx.staffDocument.count({where:{workerId:user.id,checkId:id,removedAt:null}})>=10)throw Error("Evidence limit");
        await tx.staffDocument.create({data:{workerId:user.id,checkId:id,label:course.title+" — training evidence",mime:"application/pdf",data,uploadedBy:user.id}});
      });
    }catch{return fail("Could not save evidence. Refresh before retrying.",409);}
    revalidatePath("/worker/training");revalidatePath("/admin/staff/"+user.id);revalidatePath("/admin/staff/"+user.id+"/training");
    return Response.json({ok:true,message:"Evidence submitted privately. Agency review is required before clearance."});
  }
  return fail("Choose an applicable training action.");
}
