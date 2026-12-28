import {addDays,localDate,makeWindow} from "./shift-time";

export function contractDates(first:Date,weeks:number){
  const start=localDate(first);
  return {start,last:addDays(start,weeks*7-1)};
}

export function plannedDates(first:Date,weeks:number,date:string,start:string,end:string,count:number,now:Date){
  const range=contractDates(first,weeks);
  if(!Number.isInteger(count)||count<1||count>weeks||!makeWindow(date,start,end))return null;
  const slots=[];
  for(let i=0;i<count;i++){
    const day=addDays(date,7*i);
    const slot=makeWindow(day,start,end);
    if(!slot||day>range.last||slot.startsAt<=first||slot.startsAt<=now)return null;
    slots.push(slot);
  }
  return slots;
}
