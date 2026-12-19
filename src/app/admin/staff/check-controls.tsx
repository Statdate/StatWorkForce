"use client";

import { useState, useTransition, type ReactNode } from "react";
import { sendReminder, updateCheck } from "./check-actions";

export function Reminder({worker,item,sent}:{worker:string;item:string;sent:boolean}) {
  const [busy,start]=useTransition(), [message,set]=useState("");
  return <div className="mt-2 text-sm">
    {sent?<span className="font-semibold text-teal-800">Reminder sent today</span>:<>
      <button disabled={busy} type="button" className="min-h-10 cursor-pointer rounded-lg bg-teal-50 px-3 font-semibold text-teal-900 hover:bg-teal-100"
        onClick={()=>start(async()=>{
          try {set(await sendReminder(worker,[item]));}
          catch {set("Couldn’t confirm delivery. Refresh to check.");}
        })}>{busy?"Sending…":"Email reminder"}</button>
      {message&&<span role="status" className="ml-2">{message}</span>}
    </>}
  </div>;
}

export function CheckForm({worker,demo,children}:{worker:string;demo:boolean;children:ReactNode}) {
  const [busy,start]=useTransition(),[message,set]=useState("");
  return <form className="mt-3 text-sm" onSubmit={e=>{
    e.preventDefault();
    const form=e.currentTarget;
    const data=new FormData(form,(e.nativeEvent as SubmitEvent).submitter);
    if(data.get("action")==="remove" && !confirm("Remove this requirement? Declinations will require a new signature if reassigned. Previous signed forms are retained."))return;
    if(data.get("action")==="reset" && !confirm("Clear these dates and mark this item missing?"))return;
    start(async()=>{
      try {
        const result=await updateCheck(data);
        set(result);
        if(result==="Checklist updated." && data.get("action")==="assign")form.reset();
      } catch {set("Couldn’t confirm the change. Refresh to check.");}
    });
  }}>
    <input type="hidden" name="worker" value={worker}/><input type="hidden" name="mode" value={demo?"demo":"live"}/>
    <fieldset disabled={busy} className="min-w-0 space-y-3">{children}</fieldset>
    {(busy||message)&&<p className="mt-2 font-semibold" role="status">{busy?"Saving…":message}</p>}
  </form>;
}

export function RequestList({worker,email,items}:{worker:string;email:string;items:{id:string;category:string;name:string}[]}) {
  const [picked,setPicked]=useState<string[]>([]);
  const [busy,start]=useTransition(),[message,setMessage]=useState("");
  const selected=items.filter(i=>picked.includes(i.id)).map(i=>i.id);
  return <details className="mt-3 rounded-xl bg-teal-50 p-3 text-sm">
    <summary className="cursor-pointer font-bold text-teal-900">Email checklist · {items.length} available</summary>
    <p className="my-2">One secure portal link to {email}. Items already sent today are excluded.</p>
    {!!items.length&&<fieldset disabled={busy}>
      <button type="button" className="py-2 font-semibold text-teal-900" onClick={()=>setPicked(selected.length===items.length?[]:items.map(i=>i.id))}>{selected.length===items.length?"Clear selection":"Select all"}</button>
      <div className="max-h-64 overflow-y-auto rounded-lg bg-white p-2">
        {items.map(i=><label key={i.id} className="flex items-center gap-2 border-b border-slate-100 p-2">
          <input type="checkbox" className="size-4 shrink-0 accent-teal-800" checked={selected.includes(i.id)} onChange={e=>setPicked(e.target.checked?[...selected,i.id]:selected.filter(id=>id!==i.id))}/>
          <span>{i.name}<small className="block text-slate-500">{i.category}</small></span>
        </label>)}
      </div>
      <button type="button" disabled={!selected.length} className="mt-2 rounded-lg bg-teal-900 px-3 py-2 font-semibold text-white disabled:opacity-50"
        onClick={()=>start(async()=>{
          try { const result=await sendReminder(worker,selected); setMessage(result); if(result.includes("sent.")||result.includes("sent in"))setPicked([]); }
          catch {setMessage("Couldn’t confirm delivery. Refresh before retrying.");}
        })}>{busy?"Sending…":"Send checklist ("+selected.length+")"}</button>
    </fieldset>}
    {message&&<p role="status" className="mt-2 font-semibold">{message}</p>}
  </details>;
}
