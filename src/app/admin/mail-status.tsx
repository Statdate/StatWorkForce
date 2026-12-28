import {after} from "next/server";
import {revalidatePath} from "next/cache";
import {requireAgencyAdmin} from "@/lib/dal";
import {prisma} from "@/lib/prisma";
import {dispatchWorkflowMail} from "@/lib/staff-mail";

async function retry(form:FormData){
  "use server";
  await requireAgencyAdmin();
  await prisma.workflowMail.updateMany({where:{id:String(form.get("id")),nextAttemptAt:null},data:{attempts:0,nextAttemptAt:new Date()}});
  after(dispatchWorkflowMail);
  revalidatePath("/admin");
}

export async function MailStatus(){
  const failures=await prisma.workflowMail.findMany({where:{nextAttemptAt:null},orderBy:{createdAt:"asc"},take:30,select:{id:true,recipient:true,subject:true}});
  if(!failures.length)return null;
  return <details className="mb-4 rounded-xl bg-amber-50 p-3 text-sm">
    <summary className="font-semibold">Email delivery needs attention ({failures.length})</summary>
    {failures.map(m=><form key={m.id} action={retry} className="mt-2 flex flex-wrap items-center gap-3">
      <span>{m.subject} · {m.recipient}</span><button className="underline" name="id" value={m.id}>Retry email</button>
    </form>)}
  </details>;
}
