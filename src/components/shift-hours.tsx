"use client";

import { useState } from "react";
import { normalizeTime } from "@/lib/shift-time";
type Props = { start?: string; end?: string; onChange?: (field:"start"|"end",value:string)=>void };
export function ShiftHours({start,end,onChange}:Props){
  const [draft,setDraft]=useState({start:start??"",end:end??""});
  const a=normalizeTime(onChange ? start??"" : draft.start), b=normalizeTime(onChange ? end??"" : draft.end);
  function update(key:"start"|"end",value:string){
    if(onChange) onChange(key,value);
    else setDraft(old=>({...old,[key]:value}));
  }
  return <>
    {(["start","end"] as const).map(key=>{
      const time = onChange?(key==="start"?start:end):draft[key];
      return <label key={key} className="min-w-0 text-sm font-semibold">{key==="start"?"Start":"End"}
        <input type="text" name={key} autoComplete="off" inputMode="numeric" placeholder={key==="start"?"0700":"1900"}
          value={time}
          className="mt-1 block min-h-11 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-2 text-base font-semibold tabular-nums focus:border-teal-700"
          required pattern="([01][0-9]|2[0-3]):?[0-5][0-9]" title="24-hour time, for example 0700 or 19:00"
          onChange={e=>{e.currentTarget.setCustomValidity("");update(key,e.currentTarget.value);}}
          onInvalid={e=>e.currentTarget.setCustomValidity("Enter four digits in 24-hour time, from 0000 to 2359.")}
          onBlur={e=>{
            const formatted=normalizeTime(e.currentTarget.value);
            if(formatted) update(key,formatted);
          }} />
      </label>;
    })}
    <p className="col-span-2 text-xs font-normal leading-5 text-slate-600">24-hour Pacific time · 0700 or 07:00. {a && b ? b<a ? <b>Ends the next day (+1 day).</b> : b===a ? <b className="text-red-800">Choose different times.</b> : "Ends the same day." : "Earlier end times roll over to the next day."}</p>
  </>;
}
