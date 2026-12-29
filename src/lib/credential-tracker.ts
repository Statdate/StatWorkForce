import { CREDENTIAL_TYPE_LABELS, credentialDisplayName } from "./credential-types";
import { license, categoryOf, checkName, type Check } from "./check-catalog";
import { day, localDate } from "./shift-time";
import type { Credential } from "@/generated/prisma/client";

export const choices = Object.entries(CREDENTIAL_TYPE_LABELS).filter(([key]) => key !== "OTHER");
export type Checklist = { credentialChecklist: string[]; nurseType: string; specialties: string[] };
export function requiredFor(n: Checklist) {
  if (!n.credentialChecklist.includes("AUTO")) return n.credentialChecklist;
  const keys = ["BLS"];
  if (n.nurseType === "RN") {
    keys.unshift("RN_LICENSE");
    if (n.specialties.some(s => ["PACU","PreOp","Perioperative","OR","ED","ICU"].includes(s))) keys.push("ACLS");
    if (n.credentialChecklist.includes("ONBOARDING") && n.specialties.some(s=>["PACU","PreOp","Perioperative","ED"].includes(s))) keys.push("PALS");
  }
  if (n.nurseType === "LVN") keys.unshift("LPN_LICENSE");
  return keys;
}

export function daysLeft(date: Date, now: Date) {
  return (Date.parse(date.toISOString().slice(0,10)) - Date.parse(localDate(now))) / day;
}
export function milestone(left: number) {
  if (left < 0) return -1;
  return [0,1,7,14,30,60].find(limit => left <= limit);
}
export const tones = {
  red: "bg-red-100 text-red-900",
  yellow: "bg-yellow-100 text-yellow-950",
  green: "bg-emerald-100 text-emerald-900",
};
export type Tone = keyof typeof tones;
export function status(left: number, file: string | null, type="",review?:string): { tone: Tone; label: string } {
  if (license(type)) file="optional";
  if (left < 0) return { tone: "red", label: file ? "Expired" : "Expired · Missing file" };
  if (!file) return { tone: "red", label: "Missing file" };
  if(review==="correction")return {tone:"red",label:"Correction requested"};
  if(review==="pending")return {tone:"yellow",label:(left>60?"Current dates":left===0?"Due today":left===1?"Due tomorrow":"Due in "+left+" days")+" · Pending verification"};
  if (left <= 60) return { tone: "yellow", label: left === 0 ? "Due today" : left === 1 ? "Due tomorrow" : "Due in " + left + " days" };
  return { tone: "green", label: review==="verified"?"Verified":"Current" };
}

type Document = Pick<Credential, "type"|"customName"|"expirationDate"|"fileName"> & {reviewStatus?:string};
export function checklist<T extends Document>(n: Checklist & { credentials: T[]; agencyChecks?:Check[] }, now: Date) {
  const rows: { category:number;key:string;check?:Check;name: string; record: T | null; tone: Tone; label: string }[] = n.credentials.map(record => ({
    category:0,key:record.type,record, name: credentialDisplayName(record), ...status(daysLeft(record.expirationDate,now),record.fileName,record.type,record.reviewStatus),
  }));
  for (const key of requiredFor(n)) {
    if (!n.credentials.some(c => c.type === key)) {
      rows.push({ category:0,key,record:null, name:choices.find(([k])=>k===key)?.[1] ?? key, tone:"red", label:"Missing" });
    }
  }
  for (const check of n.agencyChecks??[]) {
    const state=check.completedOn ? status(check.expires?daysLeft(check.expires,now):Infinity,"recorded","","verified") : check.signedAt ? {tone:"red" as const,label:"Signed · awaiting review"} : {tone:"red" as const,label:"Missing"};
    rows.push({category:categoryOf(check.key),key:check.key,check,record:null,name:checkName(check),...state});
  }
  const totals = { red:0, yellow:0, green:0 };
  for (const row of rows) totals[row.tone]++;
  const priority = { red:0, yellow:1, green:2 };
  rows.sort((a,b) => priority[a.tone]-priority[b.tone]);
  return { rows, totals };
}

export function clearanceIssues(n:Checklist & {credentials:(Document & {expirationDate:Date})[];agencyChecks:Check[]},
  request:{clientId:string;client:{clearanceKeys:string[]};unit:string;specialty:string;endsAt:Date},now:Date) {
  const rows=checklist(n,now).rows.filter(r=>{
    if(!r.check)return true;
    if(r.check.facilityId && r.check.facilityId!==request.clientId)return false;
    if(r.key==="SKILLS")return r.check.scope.split(":").at(-1)===request.specialty;
    return r.key!=="UNIT"||r.check.scope.toLowerCase()===(request.clientId+":"+request.unit).toLowerCase();
  });
  const required=new Set([...request.client.clearanceKeys,"CLEARANCE",...(n.nurseType==="RN"?["RN_LICENSE"]:[])]);
  const missing=[...required].filter(k=>!rows.some(r=>r.key===k&&(!r.check||r.check.facilityId===request.clientId)));
  const gaps=rows.filter(r=>r.tone==="red"||(r.check?.completedOn&&daysLeft(r.check.completedOn,now)>0)||r.record?.reviewStatus==="pending"||
    (r.record&&daysLeft(r.record.expirationDate,request.endsAt)<0)||(r.check?.expires&&daysLeft(r.check.expires,request.endsAt)<0));
  return [...missing,...gaps.map(r=>r.name)];
}

export function clearanceGaps(...args:Parameters<typeof clearanceIssues>) {
  return clearanceIssues(...args).length;
}

export function clearanceSummary(...args:Parameters<typeof clearanceGaps>) {
  const gaps=clearanceGaps(...args);
  return gaps?"Review clearance · "+gaps+" outstanding":"Checklist current · Check onboarding release";
}
