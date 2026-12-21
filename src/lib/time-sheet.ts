import {addDays,localDate} from "./shift-time";

export const fields = {clockIn:"IN",mealStart:"MEAL_START",mealEnd:"MEAL_END",clockOut:"OUT"} as const;
export type Times = Record<keyof typeof fields,Date|null>;
export const keys = Object.keys(fields) as (keyof Times)[];
export type Punch = {kind:string;recordedAt:Date};
export function added(times:Times) {
  return keys.flatMap(k=>times[k]?[{kind:fields[k],recordedAt:times[k],late:true}]:[]);
}
type Correction=Times & {approved:boolean|null;submittedAt?:Date};
export function timeline(original:Punch[], requests:Correction[]) {
  // Apply only approved changes, independent of database return order.
  // A proposal being checked has no submission timestamp yet and goes last.
  const approved=requests.filter(c=>c.approved).sort((a,b)=>
    (a.submittedAt?.getTime()??Infinity)-(b.submittedAt?.getTime()??Infinity));
  const events=original.map(p=>({...p,late:false,originalTime:null as Date|null}));
  for(const request of approved){
    for(const punch of added(request)){
      // There is one shift start/end, but a shift can have multiple meal pairs.
      const existing=punch.kind==="IN"||punch.kind==="OUT"
        ?events.find(e=>e.kind===punch.kind):undefined;
      if(existing){
        if(!existing.late)existing.originalTime=existing.recordedAt;
        existing.recordedAt=punch.recordedAt;
        existing.late=true;
      }else events.push({...punch,originalTime:null});
    }
  }
  return events.sort((a,b)=>+a.recordedAt- +b.recordedAt);
}
export function next(last?:string){
  if(!last)return ["IN"];
  if(last==="MEAL_START")return ["MEAL_END"];
  if(last==="IN"||last==="MEAL_END")return ["MEAL_START","OUT"];
  return [];
}
export function valid(events:Punch[]){
  return events.every((p,i)=>next(events[i-1]?.kind).includes(p.kind)&&(!i||p.recordedAt>events[i-1].recordedAt));
}
export function worked(events:Punch[]){
  if(events.at(-1)?.kind!=="OUT"||!valid(events))return null;
  let ms=0;
  for(let i=1;i<events.length;i+=2)ms+=+events[i].recordedAt- +events[i-1].recordedAt;
  return ms;
}
export const duration=(ms:number)=>{
  const s=Math.floor(ms/1000);
  return [Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(v=>String(v).padStart(2,"0")).join(":");
};
export function monday(date:Date){
  const day=localDate(date);
  return addDays(day,-((new Date(day).getUTCDay()+6)%7));
}
export const stamp=(date:Date)=>date.toLocaleString("en-US",{timeZone:"America/Los_Angeles",timeZoneName:"short",hourCycle:"h23"});

// Additive mobile response: current approved time plus the original device punch,
// if a clock correction replaced one. Prior approved requests remain in history.
export function displayTimecardPunch(p:ReturnType<typeof timeline>[number],label:string){
  return {kind:p.kind,late:p.late,label,time:stamp(p.recordedAt),
    originalTime:p.originalTime?stamp(p.originalTime):null};
}
