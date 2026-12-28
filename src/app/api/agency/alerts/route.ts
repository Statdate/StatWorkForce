import {expireOffers} from "@/lib/data/expire-offers";
import { responseWindow } from "@/lib/staff-openings";
import { createHash } from "node:crypto";
import { getApiUser, isAgencyAdmin } from "@/lib/dal";
import { shift, staffId } from "@/lib/agency";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const user = await getApiUser();
  if (!user || !isAgencyAdmin(user)) return new Response(null, { status: 403 });
  const hospitalId=staffId;
  const now = new Date();
  await expireOffers(now);
  const [requests, availability, documents, staff] = await Promise.all([
    prisma.agencyRequest.findMany({
    where: { client: { archivedAt: null, isDemo:false, status:{ not:"INACTIVE" } }, AND:responseWindow(now), closedAt: null },
    select: { id: true, unit: true, startsAt: true, endsAt: true, reviewedAt: true, notes:true,weeks:true,weeklyHours:true,specialty: true, nurseType: true, quantity: true,
      client: { select: { isDemo: true, facilityName: true } }, responses: { select: { worker:{select:{firstName:true,lastName:true}}, workerId: true, matchedAt: true, acceptedAt:true, declinedAt:true, notices:{select:{sentAt:true,nextAttemptAt:true}}, interestedAt: true }, orderBy: { workerId: "asc" } } },
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    }),
    prisma.agencyAvailability.findMany({
      where: { endsAt: { gt: now }, worker:{hospitalId} }, select: { id: true, startsAt: true, endsAt: true }, orderBy: { id: "asc" },
    }),
    prisma.user.findMany({where:{hospitalId,accountType:"WORKER"},select:{id:true,firstName:true,lastName:true,phone:true,isActive:true,specialties:true,nurseType:true},orderBy:{id:"asc"}}),
    prisma.credential.aggregate({ where: { user: { hospitalId } }, _max: { updatedAt: true }, _count: true }),
  ]);
  const waiting=requests.flatMap(r=>{
    if(r.weeks||r.responses.filter(a=>a.matchedAt).length>=r.quantity)return [];
    return r.responses.filter(a=>a.interestedAt&&!a.matchedAt&&!a.declinedAt).map(a=>({
      id:r.id,started:r.startsAt<=now,name:a.worker.firstName+" "+a.worker.lastName,facility:r.client.facilityName,
      at:r.startsAt.getTime()
    }));
  }).sort((a,b)=>a.at-b.at);
  const first=waiting[0];
  function summary() {
    const unread = requests.filter(r => r.startsAt>now&&!r.reviewedAt);
    const item = unread[0];
    if (!item) return "";
    return unread.length + " new · " + item.client.facilityName + " · " +
      item.quantity + " × " + item.specialty + " " + item.nurseType + " · " + item.unit + " · " + shift(item);
  }
  return Response.json({
    live: summary(),
    approval:first?{id:first.id,started:first.started,name:first.name,facility:first.facility,count:waiting.length}:null,
    stamp: createHash("sha256").update(JSON.stringify([requests,availability,documents,staff,requests.map(r=>r.startsAt<=now)])).digest("hex"),
  }, { headers: { "Cache-Control": "private, no-store" } });
}
