import {released} from "./onboarding";
import {clearanceGaps} from "@/lib/credential-tracker";
import {expireOffers} from "./expire-offers";
import { responseWindow } from "@/lib/staff-openings";
import { after } from "next/server";
import { dispatchShiftNotices } from "@/lib/staff-mail";
import { shift } from "@/lib/shift-time";
import "server-only";
import { alertOwner } from "@/lib/mobile-owner";
import type {CurrentUser} from "@/lib/dal";
import {prisma} from "@/lib/prisma";
import {demoId,signupIssue,rosterSelect,team,value} from "@/lib/agency";
export async function respondForUser(user: CurrentUser, form: FormData) {
  const requestId = value(form,"id"), workerId = user.id;
  return prisma.$transaction(async tx => {
    await expireOffers(new Date(),tx,requestId);
    const request = await tx.agencyRequest.findFirst({
      where: { id: requestId, contractId:null, OR:[{agencyListing:true},{client:{portalHospitalId:{not:null}}}], client: { isDemo: user.hospitalId === demoId, archivedAt: null, status: { not: "INACTIVE" } }, closedAt: null, AND:responseWindow(new Date()) },
      include: { responses: true, client:{select:{facilityName:true}} },
    });
    if (!request) return "That assignment is no longer open.";
    const mine = request.responses.find(r => r.workerId === workerId);
    if (mine?.matchedAt) return "Contact Stat Workforce to change your match.";
    if (value(form,"withdraw")) {
      await tx.agencyResponse.deleteMany({ where: { requestId, workerId, matchedAt: null } });
      return "Response withdrawn.";
    }
    if (request.responses.filter(r => r.matchedAt).length >= request.quantity) return "All openings are matched.";
    const worker = await tx.user.findUniqueOrThrow({ where: { id: workerId }, select: rosterSelect(new Date()) });
    const issue=signupIssue(worker,request);
    if(issue)return issue;
    if (!mine) await tx.agencyResponse.create({ data: { requestId, workerId, interestedAt: new Date() } });
    else if (!mine.interestedAt) await tx.agencyResponse.update({where:{requestId_workerId:{requestId,workerId}},data:{interestedAt:new Date(),declinedAt:null}});
    if(!mine?.interestedAt && user.hospitalId!==demoId){
      await tx.shiftNotice.create({data:{requestId,workerId,kind:"interest"}});
      const title=request.weeks?"New travel interest":"New shift volunteer";
      await alertOwner(tx,title,[worker.firstName+" "+worker.lastName,request.client.facilityName,request.unit,shift(request)].join(" · "),requestId,title);
      after(dispatchShiftNotices);
    }
    return request.weeks ? "Travel interest sent. Stat Workforce will review your inquiry." : "You volunteered for this shift. Await confirmation before reporting.";
  }, {isolationLevel:"Serializable"});
}

export async function decideOfferForUser(user:CurrentUser,form:FormData){
  const demo=user.hospitalId===demoId;
  const requestId=value(form,"id"),workerId=user.id;
  const decision=value(form,"decision");
  const stale="This offer is no longer waiting for a response. Refresh your assignments.";
  return prisma.$transaction(async tx=>{
    if(decision!=="accept"&&decision!=="decline")return stale;
    const matchedAt=new Date(value(form,"offer"));
    if(!Number.isFinite(+matchedAt))return stale;
    const now=new Date();
    const key={requestId,workerId};
    if(decision==="accept"){
      const offer=await tx.agencyResponse.findFirst({where:{...key,matchedAt,acceptedAt:null,declinedAt:null,worker:team(demo),
        request:{closedAt:null,startsAt:{gt:now},client:{isDemo:demo,archivedAt:null,status:{not:"INACTIVE"}}}},
        select:{worker:{select:rosterSelect(now)},request:{include:{client:{select:{clearanceKeys:true}}}}}});
      if(!offer)return stale;
      const issue=signupIssue(offer.worker,offer.request);
      if(issue)return issue;
      if(clearanceGaps(offer.worker,offer.request,now))return "Clearance incomplete. Contact Stat Workforce to review your checklist before accepting.";
      if(!await released(tx,workerId,requestId,now))return "Onboarding incomplete. Contact Stat Workforce for assignment clearance.";
    }
    const changed=await tx.agencyResponse.updateMany({
      where:{...key,matchedAt,acceptedAt:null,declinedAt:null,worker:team(demo),
        request:{closedAt:null,startsAt:{gt:now},client:{isDemo:demo,archivedAt:null,status:{not:"INACTIVE"}}}},
      data:decision==="accept"?{acceptedAt:now}:{declinedAt:now,matchedAt:null,interestedAt:null}
    });
    if(!changed.count)return stale;
    await tx.shiftNotice.deleteMany({where:{...key,kind:"offer",sentAt:null}});
    const declinedTravel=decision==="decline"&&await tx.agencyRequest.updateMany({where:{id:requestId,contractId:{not:null}},data:{closedAt:now}});
    if(declinedTravel&&declinedTravel.count){
      const date=await tx.agencyRequest.findUniqueOrThrow({where:{id:requestId},select:{unit:true,startsAt:true,endsAt:true}});
      if(!demo)await alertOwner(tx,"Travel shift declined",user.firstName+" "+user.lastName+" · "+date.unit+" · "+shift(date),requestId);
      return "Offer declined. Your other travel shifts are unchanged.";
    }
    if(!demo)await alertOwner(tx,decision==="accept"?"Offer accepted":"Offer declined",user.firstName+" "+user.lastName,requestId);
    if(decision==="decline")return "Offer declined. Stat Workforce can now offer it to another nurse.";
    if(!demo)await tx.shiftNotice.createMany({data:["admin","hospital"].map(kind=>({...key,kind}))});
    return "Offer accepted. Your scheduled shift is confirmed. Contact Stat Workforce for reporting instructions.";
  }, {isolationLevel:"Serializable"});
}
