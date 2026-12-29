import {released} from "./onboarding";
import {clearanceGaps} from "@/lib/credential-tracker";
import {expireOffers} from "./expire-offers";
import {enqueue} from "../workflow-mail";
import {shift} from "../shift-time";
import "server-only";
import { responseWindow } from "@/lib/staff-openings";
import { createHash } from "node:crypto";
import { team,fit,rosterSelect,value } from "@/lib/agency";
import { queueEmployeeOffer } from "@/lib/employee-push";
import type { Prisma,AgencyRequest,AgencyResponse } from "@/generated/prisma/client";

export function requestVersion(r:AgencyRequest & {responses:AgencyResponse[]}){
  const answers=r.responses.map(a=>[a.workerId,a.interestedAt,a.matchedAt,a.acceptedAt,a.declinedAt]).sort((a,b)=>String(a[0]).localeCompare(String(b[0])));
  return createHash("sha256").update(JSON.stringify([r.id,r.clientId,r.unit,r.specialty,r.nurseType,r.startsAt,r.endsAt,r.quantity,r.weeks,r.weeklyHours,r.notes,r.reviewedAt,r.agencyListing,answers])).digest("hex");
}
export async function changeRequest(tx:Prisma.TransactionClient,form:FormData){
    const requestId=value(form,"id"),workerId=value(form,"worker"),action=value(form,"action"),demo=false;
    await expireOffers(new Date(),tx,requestId);
    const request = await tx.agencyRequest.findFirst({
      where: { id: requestId, client: { isDemo: demo, archivedAt: null,status:{not:"INACTIVE"} }, closedAt: null, AND:action==="confirm"?responseWindow(new Date()):{startsAt:{gt:new Date()}} },
      include: { responses: true, client:{select:{facilityName:true,clearanceKeys:true}} },
    });
    if (!request) return "That request is no longer open.";
    if(requestVersion(request)!==value(form,"version"))return "Request changed. Review the updated shift before continuing.";
    const reviewedAt = new Date();
    if (action === "review") {
      await tx.agencyRequest.update({ where: { id: requestId }, data: { reviewedAt } });
      return request.weeks || request.agencyListing ? "Request reviewed." : "Request reviewed. Matching staff can already volunteer.";
    }
    const key = { requestId, workerId };
    const response = request.responses.find(r => r.workerId === workerId);
    if(action==="retry" && !demo && response?.matchedAt){
      const retry=await tx.shiftNotice.updateMany({where:{...key,sentAt:null,nextAttemptAt:null},
        data:{attempts:0,nextAttemptAt:new Date()}});
      return retry.count?"Email retry queued.":"No failed emails to retry.";
    }
    if(request.contractId&&action!=="release"&&action!=="retry")return "Manage this shift in Travel schedules.";
    if (action === "release" && response?.matchedAt) {
      if(value(form,"offer")!==response.matchedAt.toISOString() || value(form,"accepted")!==(response.acceptedAt?.toISOString()??""))
        return "The offer changed. Review the latest status before removing it.";
      if(response.acceptedAt&&value(form,"coordinated")!=="yes")return "Coordinate cancellation first.";
      if(request.weeks&&await tx.agencyRequest.findFirst({where:{contractId:request.id,closedAt:null,responses:{some:{workerId,matchedAt:{not:null}}}}}))return "Remove this nurse’s additional travel shifts before cancelling the contract.";
      if(request.contractId)await tx.agencyRequest.update({where:{id:request.id},data:{closedAt:reviewedAt}});
      if(response.acceptedAt){
        const nurse=await tx.user.findUniqueOrThrow({where:{id:workerId},select:{email:true}});
        const details=request.client.facilityName+" · "+request.unit+"\n"+shift(request);
        const title=request.weeks?"Travel assignment cancelled":"Shift cancelled";
        if(nurse.email)await enqueue(tx,nurse.email,title+" | Stat Workforce",title+". Do not report for this assignment.\n\n"+details+"\n\nQuestions? Call (661) 235-3941.");
        await tx.notification.create({data:{userId:workerId,type:"GENERAL",title,body:details,payload:{cancelled:true}}});
      }
      await tx.shiftNotice.deleteMany({where:key});
      if (response.interestedAt && request.weeks) await tx.agencyResponse.update({ where: { requestId_workerId: key }, data: { matchedAt: null, acceptedAt:null, declinedAt:null } });
      else await tx.agencyResponse.delete({ where: { requestId_workerId: key } });
      return "Match removed. You can select another nurse.";
    }
    const confirm=action==="confirm"&&!request.weeks&&!!response?.interestedAt&&!response.declinedAt;
    if(action==="confirm"&&!confirm)return "Volunteer response unavailable. Refresh this shift.";
    if ((action !== "match" && !confirm) || response?.matchedAt || request.responses.filter(r => r.matchedAt).length >= request.quantity) return "Check remaining openings.";
    const worker = await tx.user.findFirst({ where: { id: workerId, ...team(demo) }, select: rosterSelect(reviewedAt) });
    if (!worker || !fit(worker, request, value(form,"confirmed")==="yes" || (!request.weeks&&!!response?.interestedAt))) return "Check availability, role, specialty and other matches.";
    if(!demo && !worker.email)return "Add a staff login email before sending an offer.";
    if(confirm&&clearanceGaps(worker,request,reviewedAt))return "Clearance incomplete. Review the nurse’s checklist and facility clearance before confirming.";
    if(confirm&&!await released(tx,workerId,requestId,reviewedAt))return "Complete onboarding and release this assignment before confirming.";
    await tx.shiftNotice.deleteMany({where:key});
    if(confirm){
      await tx.agencyResponse.update({where:{requestId_workerId:key},data:{matchedAt:reviewedAt,acceptedAt:reviewedAt}});
      await tx.shiftNotice.createMany({data:["confirmation","hospital","admin"].map(kind=>({...key,kind}))});
      await tx.agencyRequest.update({where:{id:requestId},data:{reviewedAt}});
      return "Volunteer confirmed. Confirmation emails queued.";
    }
    await tx.agencyResponse.upsert({ where:{requestId_workerId:key}, create:{...key,matchedAt:reviewedAt},
      update:{matchedAt:reviewedAt,acceptedAt:null,declinedAt:null} });
    if(!demo){await tx.shiftNotice.create({data:{...key,kind:"offer"}});await queueEmployeeOffer(tx,workerId,request,reviewedAt);}
    await tx.agencyRequest.update({ where: { id: requestId }, data: { reviewedAt } });
    return "Match saved. Offer queued for email. Awaiting the nurse’s response.";
}
