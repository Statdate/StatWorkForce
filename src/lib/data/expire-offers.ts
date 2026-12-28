import {prisma} from "@/lib/prisma";
import type {Prisma} from "@/generated/prisma/client";

// Never release a confirmed shift or touch time records.
export async function expireOffers(now:Date,db:Pick<Prisma.TransactionClient,"agencyResponse">=prisma,requestId?:string){
  const where={requestId,matchedAt:{not:null},acceptedAt:null,declinedAt:null,
    punches:{none:{}},corrections:{none:{}},request:{startsAt:{lte:now},closedAt:null}};
  if(!await db.agencyResponse.findFirst({where,select:{workerId:true}}))return;
  await db.agencyResponse.updateMany({where,data:{matchedAt:null,interestedAt:null}});
}
