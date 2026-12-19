"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { ShiftHours } from "@/components/shift-hours";
import { addDays, batchLimit, checkDates, day, localDate, normalizeTime, shiftHours, type Window } from "@/lib/shift-time";
import { saveDates, removeDates, type Target } from "./actions";

type Slot=Window & {id:string};
const days=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
const presets=[["Days","07:00","19:00"],["Nights","19:00","07:00"],["Early","07:00","15:00"]];
const panel="min-w-0 space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6";
const row="flex flex-wrap items-center justify-between gap-2";
const pick="cursor-pointer rounded-xl border border-slate-200 bg-white font-semibold text-slate-700 hover:border-teal-600 aria-pressed:border-teal-800 aria-pressed:bg-teal-50 aria-pressed:text-teal-900 disabled:cursor-default disabled:opacity-40";
const link="cursor-pointer text-sm font-semibold text-teal-800 underline-offset-4 hover:underline disabled:opacity-40";
const dateFormat=new Intl.DateTimeFormat("en-US",{timeZone:"UTC",weekday:"short",month:"short",day:"numeric",year:"numeric"});
const label=(date:string)=>dateFormat.format(new Date(date));
const toggle=<T,>(list:T[],value:T)=>list.includes(value)?list.filter(v=>v!==value):[...list,value];

export function AvailabilityPlanner({saved,now,target}:{saved:Slot[];now:Date;target?:Target}) {
  const today=localDate(now);
  const first=today.slice(0,7)+"-01";
  const [month,setMonth]=useState(first);
  const [dates,setDates]=useState<string[]>([]);
  const [from,setFrom]=useState(today);
  const [through,setThrough]=useState(addDays(today,27));
  const [weekdays,setWeekdays]=useState<number[]>([]);
  const [hours,setHours]=useState({start:"07:00",end:"19:00"});
  const [message,setMessage]=useState("");
  const [last,setLast]=useState<Slot[]>([]);
  const [removing,setRemoving]=useState<string[]>([]);
  const [confirming,setConfirming]=useState(false);
  const [busy,run]=useTransition();
  const a=normalizeTime(hours.start), b=normalizeTime(hours.end);
  const invalid=!a || !b ? "Use 0000 through 2359 for both times." : a===b ? "Start and end must be different." : "";
  const checked=invalid?{ready:[],skipped:[]}:checkDates(dates,a,b,saved,now);
  const startDay=new Date(month).getUTCDay();
  const next=addDays(month,32).slice(0,7)+"-01";
  const previous=addDays(month,-1).slice(0,7)+"-01";
  const count=(Date.parse(next)-Date.parse(month))/day;
  const monthName=new Date(month).toLocaleDateString("en-US",{month:"long",year:"numeric",timeZone:"UTC"});
  const scheduled=new Set(saved.map(s=>localDate(s.startsAt)));
  const range=(Date.parse(through)-Date.parse(from))/day+1;
  const inRange=from>=today && range>=1 && range<=batchLimit && through.length===10;
  const pattern=inRange?Array.from({length:range},(_,i)=>addDays(from,i)).filter(d=>weekdays.includes(new Date(d).getUTCDay())):[];
  const combined=[...new Set([...dates,...pattern])];
  const selected=saved.filter(s=>removing.includes(s.id));

  function save(){
    setMessage("");
    run(async()=>{
      try {
        const result=await saveDates({dates,start:a,end:b},target);
        if("error" in result){setMessage(result.error);return;}
        const n=result.added.length;
        if(n) setLast(result.added);
        setMessage("Saved "+n+(n===1?" date.":" dates.")+(result.skipped.length?" Skipped "+result.skipped.length+". Review the remaining dates.":""));
        setDates(result.skipped.map(s=>s.date));
      } catch {setMessage("Connection interrupted. Refresh to check what was saved.");}
    });
  }
  function remove(slots:Slot[]){
    setMessage("");
    run(async()=>{
      try {
        const result=await removeDates(slots,target);
        if(result.removed===undefined){setMessage(result.error);return;}
        const n=result.removed;
        setMessage("Removed "+n+(n===1?" date.":" dates.")+(n!==slots.length?" Changed or expired entries were skipped.":""));
        setLast(old=>old.filter(s=>!slots.some(x=>x.id===s.id)));
        setRemoving([]);setConfirming(false);
      } catch {setMessage("Connection interrupted. Refresh to check your hours.");}
    });
  }

  return <fieldset disabled={busy} aria-busy={busy} className="min-w-0 space-y-5">
    <div className="grid items-start gap-5 lg:grid-cols-[1.25fr_1fr]">
      <section className={panel}>
        <div className={row}><h2 className="text-xl font-bold">1. Choose dates</h2>
          <button className={link} disabled={!dates.length} onClick={()=>setDates([])}>Clear selection</button></div>
        <div className={row}>
          <button className={pick+" size-10 text-xl"} aria-label="Previous month" disabled={month<=first} onClick={()=>setMonth(previous)}>‹</button>
          <h3 className="text-base font-bold" aria-live="polite">{monthName}</h3>
          <button className={pick+" size-10 text-xl"} aria-label="Next month" onClick={()=>setMonth(next)}>›</button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center sm:gap-2">
          {days.map(d=><span key={d} className="pb-1 text-xs font-semibold text-slate-500">{d}</span>)}
          {Array.from({length:count},(_,i)=>{
            const date=addDays(month,i),chosen=dates.includes(date),posted=scheduled.has(date);
            return <button key={date} style={i===0?{gridColumnStart:startDay+1}:undefined}
              aria-label={label(date)+(posted?", saved hours":"")} aria-pressed={chosen} aria-current={date===today?"date":undefined}
              disabled={date<today || (!chosen && dates.length>=batchLimit)} onClick={()=>setDates(toggle(dates,date))}
              className="relative h-11 cursor-pointer rounded-lg border border-slate-100 bg-slate-50 text-sm font-semibold tabular-nums hover:border-teal-600 aria-[current=date]:ring-1 aria-[current=date]:ring-teal-700 aria-pressed:border-[#8b1020] aria-pressed:bg-[#8b1020] aria-pressed:text-white disabled:cursor-default disabled:border-transparent disabled:bg-white disabled:text-slate-300 sm:h-14 sm:text-base">
              {i+1}{posted && <span className={"absolute bottom-1 left-1/2 size-1.5 -translate-x-1/2 rounded-full "+(chosen?"bg-white":"bg-teal-700")} />}
            </button>;
          })}
        </div>
        <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-slate-600">
          <span><span className="mr-1 inline-block size-2.5 rounded-sm bg-[#8b1020]" /> {dates.length} selected</span>
          <span><span className="mr-1 inline-block size-2 rounded-full bg-teal-700" /> Saved hours</span>
          <button className={link+" ml-auto"} onClick={()=>setMonth(first)}>Today</button>
        </div>
        <details className="rounded-xl bg-slate-50 p-3">
          <summary className="cursor-pointer py-1 text-sm font-bold text-teal-900">Repeat by weekday</summary>
          <div className="mt-3 grid grid-cols-2 gap-2 text-xs font-semibold">
            {(["From","Through"] as const).map((name,i)=><label key={name} className="min-w-0">{name}
              <input className="mt-1 block min-h-11 w-full min-w-0 appearance-none rounded-lg border border-slate-300 bg-white px-1.5 text-sm" type="date" min={i?from:today} value={i?through:from} onChange={e=>(i?setThrough:setFrom)(e.target.value)}/></label>)}
          </div>
          <div className="my-3 grid grid-cols-7 gap-1">{days.map((d,i)=><button key={d} className={pick+" h-11 text-[11px] sm:text-xs"} aria-pressed={weekdays.includes(i)} onClick={()=>setWeekdays(toggle(weekdays,i))}>{d}</button>)}</div>
          {!inRange && <p role="alert" className="mb-2 text-sm text-red-800">Choose a date range of 1 to 366 days starting today or later.</p>}
          {combined.length>batchLimit && <p role="alert">Select up to 366 dates per batch.</p>}
          <button className={link} disabled={!pattern.length || combined.length>batchLimit || dates.length===combined.length} onClick={()=>{setDates(combined);setMonth(pattern[0].slice(0,7)+"-01");}}>Add matching dates ({combined.length-dates.length})</button>
        </details>
      </section>
      <section className={panel}>
        <h2 className="text-xl font-bold">2. Set hours</h2>
        <div className="grid grid-cols-3 gap-1.5">
          {presets.map(([title,start,end])=><button key={title} className={pick+" py-3 text-sm"} aria-pressed={a===start && b===end} onClick={()=>setHours({start,end})}>{title}
            <span className="mt-1 block text-[11px] font-medium tabular-nums sm:text-xs">{start}–{end}</span>
          </button>)}
        </div>
        <div className="grid grid-cols-2 gap-x-3 gap-y-2">
          <ShiftHours {...hours} onChange={(k,v)=>setHours(prev=>({...prev,[k]:v}))}/>
        </div>
        {invalid && <p role="alert" className="text-sm text-red-800">{invalid}</p>}
        <div className="space-y-3 border-t border-slate-200 pt-4">
          <h2 className="text-xl font-bold">3. Review & save</h2>
          {!dates.length?<p className="text-sm text-slate-600">Select one or more dates on the calendar.</p>:
            <><div className={row+" rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white"}>
              <span>{checked.ready.length} ready</span>
              {!invalid && <span className="tabular-nums">{a}–{b}{b<a?" (+1 day)":""} PT</span>}
            </div>
            {!!checked.skipped.length && <p className="rounded-lg bg-amber-50 p-3 text-sm font-medium text-amber-950">{checked.skipped.length} will be skipped. Saved hours stay unchanged.</p>}
            <ul className="max-h-52 divide-y divide-slate-100 overflow-y-auto text-sm">
              {[...dates].sort().map(d=>{
                const skip=checked.skipped.find(s=>s.date===d);
                return <li key={d} className={row+" py-1"}><div>{label(d)}{skip && <p className="text-xs font-semibold text-amber-900">{skip.reason}</p>}</div>
                  <button className="size-9 cursor-pointer rounded-lg text-lg text-slate-500 hover:bg-slate-100" aria-label={"Deselect "+label(d)} onClick={()=>setDates(toggle(dates,d))}>×</button></li>;
              })}
            </ul></>}
          <button className="w-full cursor-pointer rounded-xl bg-[#8b1020] p-3 font-semibold text-white hover:bg-red-900 disabled:cursor-default disabled:bg-slate-200 disabled:text-slate-600"
            disabled={!checked.ready.length} onClick={save}>{busy?"Updating…":checked.ready.length?"Save "+checked.ready.length+(checked.ready.length===1?" date":" dates"):"Save availability"}</button>
          {(message || last.length>0) && <div className={row+" rounded-xl bg-teal-50 p-3 text-sm font-semibold text-teal-950"}>
            <p role="status">{message}</p>
            {!!last.length && <button className={link} onClick={()=>remove(last)}>Undo last batch ({last.length})</button>}
          </div>}
        </div>
      </section>
    </div>
    <section className={panel} id="saved">
      <div className={row}>
        <h2 className="text-xl font-bold">Saved hours ({saved.length})</h2>
        {selected.length>0 && <button className={link} onClick={()=>{setRemoving([]);setConfirming(false);}}>Clear checked</button>}
      </div>
      {!saved.length ? <p className="text-sm text-slate-600">No upcoming hours saved.</p> :
        <div className="max-h-96 divide-y divide-slate-100 overflow-y-auto">
          {saved.map(s=><div key={s.id} className="flex items-center gap-3 py-3 text-sm">
            <label className="flex min-w-0 grow cursor-pointer items-center gap-3 font-medium tabular-nums">
              <input type="checkbox" className="size-5 shrink-0 accent-teal-800" checked={removing.includes(s.id)} onChange={()=>{setConfirming(false);setRemoving(toggle(removing,s.id));}}/>
              <span className="flex min-w-0 flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
                <span className="font-semibold">{label(localDate(s.startsAt))}</span>
                <span className="text-[13px] text-slate-600 sm:text-sm">{shiftHours(s)}</span>
              </span>
            </label>
            {!target && <Link className={link+" shrink-0 whitespace-nowrap rounded-lg bg-teal-50 px-3 py-2.5"} href={"/worker?edit="+s.id+"#availability"}>Edit</Link>}
          </div>)}
        </div>}
      {selected.length>0 && <div className={row}>
        {confirming && <p className="text-sm">Remove {selected.length} selected? Existing assignment responses will stay the same.</p>}
        {confirming && <button className={link} onClick={()=>setConfirming(false)}>Cancel</button>}
        <button className="cursor-pointer rounded-lg border border-red-200 px-4 py-2 text-sm font-semibold text-red-900" onClick={()=>confirming?remove(selected):setConfirming(true)}>{confirming?"Confirm removal":"Remove selected ("+selected.length+")"}</button>
      </div>}
    </section>
  </fieldset>;
}
