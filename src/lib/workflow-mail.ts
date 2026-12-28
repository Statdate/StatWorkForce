import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "./prisma";

type Send=(email:string,subject:string,body:string)=>Promise<string>;
export const office="support@statworkforce.com";
export function enqueue(tx:Prisma.TransactionClient,recipient:string,subject:string,body:string){
  return tx.workflowMail.create({data:{recipient,subject,body}});
}

// Claim each recipient separately. A crash releases the lease after five minutes.
export async function drainMail(send:Send){
  const rows=await prisma.workflowMail.findMany({where:{nextAttemptAt:{lte:new Date()}},orderBy:{nextAttemptAt:"asc"},take:12});
  for(const row of rows){
    const {id,attempts}=row;
    const lease=await prisma.workflowMail.updateMany({where:{id,attempts,nextAttemptAt:{lte:new Date()}},
      data:{attempts:{increment:1},nextAttemptAt:new Date(Date.now()+300000)}});
    if(!lease.count)continue;
    const ok=await send(row.recipient,row.subject,row.body).catch(()=>"failed")==="accepted";
    const where={id,attempts:attempts+1};
    if(ok)await prisma.workflowMail.deleteMany({where});
    else {
      const minutes=[1,5,15,60,240,720][attempts];
      await prisma.workflowMail.updateMany({where,data:{nextAttemptAt:minutes?new Date(Date.now()+60000*minutes):null}});
      if(!minutes)console.error("Workflow email needs admin retry",id);
    }
  }
}
