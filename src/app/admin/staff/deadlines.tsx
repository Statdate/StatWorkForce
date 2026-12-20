"use client";
import {useState,useTransition} from "react";
import {setDeadlines} from "./deadline-actions";
import {dueLabel,dueStyle,type DeadlineItem} from "@/lib/staff-deadlines";

export function Deadlines({worker,items,today}:{worker:string;items:DeadlineItem[];today:string}){
  const [picked,set]=useState<string[]>([]);
  const [date,choose]=useState("");
  const [message,tell]=useState("");
  const [busy,start]=useTransition();
  const selected=items.filter(i=>picked.includes(i.id));
  const scheduled=items.filter(i=>i.due);
  function save(due:string|null){
    tell("");
    start(async()=>{
      try{
        const result=await setDeadlines(worker,selected.map(({id,due})=>({id,due})),due);
        tell(result);
        if(result.startsWith("Deadlines")){set([]);choose("");}
      }catch{tell("Could not confirm the change. Refresh and try again.");}
    });
  }
  return <details className="mb-3 rounded-xl border border-sky-200 bg-white p-4 text-sm">
    <summary className="cursor-pointer font-bold text-sky-950">Completion deadlines · {scheduled.length} set · {scheduled.filter(i=>i.due<today).length} overdue</summary>
    {!items.length?<p className="mt-3">No outstanding items.</p>:<fieldset disabled={busy} className="mt-3 min-w-0 space-y-3">
      <p>Choose one or more items. Dates apply through the end of the day in Pacific time. Expiration dates stay unchanged.</p>
      <button className="font-semibold text-teal-800 underline" onClick={()=>set(selected.length===items.length?[]:items.map(i=>i.id))}>{selected.length===items.length?"Deselect all":"Select all outstanding items"}</button>
      <div className="max-h-72 overflow-y-auto rounded-lg border border-slate-200">
        {Object.entries(Object.groupBy(items,i=>i.group)).map(([group,groupItems])=><div key={group}>
          <h3 className="bg-slate-100 px-3 py-2 font-semibold">{group}</h3>
          {groupItems?.map(i=><label className="flex cursor-pointer items-center gap-3 border-b border-slate-100 px-3 py-2" key={i.id}>
            <input type="checkbox" aria-label={"Deadline for "+i.name} checked={picked.includes(i.id)} onChange={e=>set(e.target.checked?[...picked,i.id]:picked.filter(k=>k!==i.id))}/>
            <span className="min-w-0 grow break-words">{i.name}</span>
            {i.due&&<span className={dueStyle(i.due,today)}>{dueLabel(i.due,today)}</span>}
          </label>)}
        </div>)}
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <label className="font-semibold">Complete by<input type="date" value={date} onChange={e=>choose(e.target.value)} className="mt-1 block rounded-lg border border-slate-300 p-2"/></label>
        <button className="rounded-lg bg-teal-900 px-4 py-2 font-semibold text-white disabled:opacity-50" disabled={!date||!selected.length} onClick={()=>save(date)}>Set deadline ({selected.length})</button>
        <button className="py-2 font-semibold text-red-900 disabled:opacity-40" disabled={!selected.some(i=>i.due)} onClick={()=>save(null)}>Clear selected dates</button>
      </div>
    </fieldset>}
    {message&&<p role="status" className="mt-2 font-semibold">{message}</p>}
  </details>;
}
