import { CREDENTIAL_TYPE_LABELS, credentialDisplayName } from "./credential-types";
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
export function status(left: number, file: string | null): { tone: Tone; label: string } {
  if (left < 0) return { tone: "red", label: file ? "Expired" : "Expired · Missing file" };
  if (!file) return { tone: "red", label: "Missing file" };
  if (left <= 60) return { tone: "yellow", label: left === 0 ? "Due today" : left === 1 ? "Due tomorrow" : "Due in " + left + " days" };
  return { tone: "green", label: "Current" };
}

type Document = Pick<Credential, "type"|"customName"|"expirationDate"|"fileName">;
export function checklist<T extends Document>(n: Checklist & { credentials: T[] }, now: Date) {
  const rows: { name: string; record: T | null; tone: Tone; label: string }[] = n.credentials.map(record => ({
    record, name: credentialDisplayName(record), ...status(daysLeft(record.expirationDate,now),record.fileName),
  }));
  for (const key of requiredFor(n)) {
    if (!n.credentials.some(c => c.type === key)) {
      rows.push({ record:null, name:choices.find(([k])=>k===key)?.[1] ?? key, tone:"red", label:"Missing" });
    }
  }
  const totals = { red:0, yellow:0, green:0 };
  for (const row of rows) totals[row.tone]++;
  const priority = { red:0, yellow:1, green:2 };
  rows.sort((a,b) => priority[a.tone]-priority[b.tone]);
  return { rows, totals };
}
