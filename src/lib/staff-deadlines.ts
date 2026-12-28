import type { Check } from "./check-catalog";
import {categories} from "./check-catalog";
import {localDate} from "./shift-time";
import {specialties} from "./skills";

type Row={key:string;name:string;category:number;tone:string;check?:Check;record:{id:string;reviewStatus?:string;expirationDate:Date}|null};
type Skill={id:string;specialty:string;submittedAt:Date|null};
export type DeadlineItem={id:string;name:string;group:string;due:string;href:string};
export const deadlineSelect={select:{item:true,due:true}} as const;
export function dueLabel(due:string,today:string){
  const formatted=new Date(due).toLocaleDateString("en-US",{dateStyle:"medium",timeZone:"UTC"});
  return (due<today?"Overdue":due===today?"Due today":"Due")+" · "+formatted;
}
export function deadlineList(rows:Row[],assessments:Skill[],dates:{item:string;due:Date}[]){
  const map=new Map(dates.map(d=>[d.item,d.due.toISOString().slice(0,10)]));
  function entry(id:string,name:string,group:string,href:string):DeadlineItem{
    return {id,name,group,href,due:map.get(id)??""};
  }
  function rowItem(r:Row){
    if(r.tone==="green"||r.check?.signedAt||(r.record?.reviewStatus==="pending"&&r.tone==="yellow"))return;
    // Keep the same key across an initial upload and a correction. A renewed record gets its own date.
    const id=r.check?"check:"+r.check.id+":"+(r.check.completedOn?.toISOString()??""):
      "doc:"+(r.key==="OTHER"?r.record?.id:r.key)+(r.record?.reviewStatus==="verified"?":"+r.record.expirationDate.toISOString():"");
    return entry(id,r.name,categories[r.category],r.check&&!r.check.facilityId&&["PRIVACY_AWARENESS","HAND_HYGIENE_AWARENESS","HIPAA","HARASSMENT","BLOODBORNE","VIOLENCE","INFECTION","FIRE","OSHA"].includes(r.key)?"/worker/training":"/worker/credentials#onboarding");
  }
  const skillItems=assessments.filter(a=>!a.submittedAt).map(a=>entry("skill:"+a.id,specialties[a.specialty]??a.specialty,"Skills checklists","/worker/skills"));
  const items=[...new Map([...rows.flatMap(r=>rowItem(r)??[]),...skillItems].map(i=>[i.id,i])).values()];
  const scheduled=items.filter(i=>i.due).sort((a,b)=>a.due.localeCompare(b.due));
  return {items,scheduled,rowItem,skillDate:(id:string)=>map.get("skill:"+id)};
}
export function dueStyle(due:string,today=localDate(new Date())){
  return "inline-block rounded-md px-2 py-1 text-xs font-semibold "+(due<today?"bg-red-100 text-red-900":due===today?"bg-amber-100 text-amber-950":"bg-sky-50 text-sky-900");
}
