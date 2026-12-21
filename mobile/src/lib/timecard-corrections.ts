// The shared API applies corrections after owner review. Keep the mobile draft
// separate from recorded punches and send only explicitly selected entries.
import type {Timecard} from "./api";

export const correctionLabels={clockIn:"Clock in",mealStart:"Lunch out",mealEnd:"Lunch in",clockOut:"Clock out"};
export type CorrectionKey=keyof typeof correctionLabels;
export const correctionKeys=Object.keys(correctionLabels) as CorrectionKey[];
export type CorrectionEntries=Partial<Record<CorrectionKey,{date:string;time:string}>>;
export type CorrectionRequest={action:"late";requestId:string;reason:string}&Partial<Record<CorrectionKey,string>>;

export function pendingCorrection(card:Timecard){
  return card.corrections?.some(p=>p.approved===null)??false;
}

export function correctionEntryLabel(card:Timecard,key:CorrectionKey){
  const endpoint=key==="clockIn"||key==="clockOut";
  const recorded=endpoint&&card.punches.some(p=>p.label===correctionLabels[key]);
  return (recorded?"Correct ":"Add missing ")+correctionLabels[key].toLowerCase();
}

export function buildCorrectionRequest(card:Timecard,entries:CorrectionEntries,reason:string):CorrectionRequest|null{
  const trimmed=reason.trim();
  if(pendingCorrection(card)||!trimmed||trimmed.length>600)return null;
  const body:CorrectionRequest={action:"late",requestId:card.requestId,reason:trimmed};
  let count=0;
  for(const key of correctionKeys){
    const entry=entries[key];
    if(!entry)continue;
    if(!/^\d{4}-\d{2}-\d{2}$/.test(entry.date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(entry.time))return null;
    const day=new Date(entry.date+"T00:00:00Z");
    if(!Number.isFinite(+day)||day.toISOString().slice(0,10)!==entry.date)return null;
    // Send Pacific wall time, not device-local time or UTC. The server checks
    // DST ambiguity, chronological order, overlaps and approval conflicts.
    body[key]=entry.date+"T"+entry.time;
    count++;
  }
  return count?body:null;
}

export function timecardTotal(cards:Timecard[]){
  // ms is the server's exact total for completed, valid shifts, after approved
  // adjustments and recorded meals. Never estimate from displayed times.
  const seconds=Math.floor(cards.reduce((sum,c)=>sum+(c.ms??0),0)/1000);
  return Math.floor(seconds/3600)+"h "+Math.floor(seconds/60)%60+"m "+seconds%60+"s";
}
