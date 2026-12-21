import type {Timecard} from "./api";

export const labels={clockIn:"Clock in",mealStart:"Lunch out",mealEnd:"Lunch in",clockOut:"Clock out"};
export type Key=keyof typeof labels;
export const keys=Object.keys(labels) as Key[];
export type Entries=Partial<Record<Key,{date:string;time:string}>>;
export const pending=(card:Pick<Timecard,"corrections">)=>!!card.corrections?.some(p=>p.approved===null);

// Older servers omit kind, so continue to recognize their clock labels.
export function fieldAction(card:Pick<Timecard,"punches">,key:Key){
  if(key==="mealStart"||key==="mealEnd")return "Add missing ";
  const kind=key==="clockIn"?"IN":"OUT";
  return card.punches.some(p=>p.kind===kind||(!p.kind&&p.label===labels[key]))?"Correct ":"Add missing ";
}

export function correctionPayload(requestId:string,entries:Entries,reason:string){
  const explanation=reason.trim();
  const active=keys.filter(k=>entries[k]);
  if(!explanation||explanation.length>600||!active.length)return null;
  const times:Partial<Record<Key,string>>={};
  for(const k of active){
    const {date,time}=entries[k]!;
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))return null;
    const day=new Date(date+"T00:00:00Z");
    if(!Number.isFinite(+day)||day.toISOString().slice(0,10)!==date)return null;
    // Send Pacific wall time, not device-local or UTC time. Server validates DST,
    // chronological order, overlaps, and approval eligibility.
    times[k]=date+"T"+time;
  }
  return {action:"late" as const,requestId,reason:explanation,...times};
}

export function total(cards:Pick<Timecard,"ms">[]){
  // Server supplies elapsed net time for valid completed shifts only.
  const seconds=Math.floor(cards.reduce((sum,c)=>sum+(c.ms??0),0)/1000);
  return Math.floor(seconds/3600)+"h "+Math.floor(seconds/60)%60+"m "+seconds%60+"s";
}
