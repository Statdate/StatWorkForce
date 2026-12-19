"use client";

import { useState, useTransition, type ReactNode } from "react";
import { sendReminder, updateCheck } from "./check-actions";

export function Reminder({worker,item,sent}:{worker:string;item:string;sent:boolean}) {
  const [busy,start]=useTransition(), [message,set]=useState("");
  return <div className="mt-2 text-sm">
    {sent?<span className="font-semibold text-teal-800">Reminder sent today</span>:<>
      <button disabled={busy} type="button" className="min-h-10 cursor-pointer rounded-lg bg-teal-50 px-3 font-semibold text-teal-900 hover:bg-teal-100"
        onClick={()=>start(async()=>{
          try {set(await sendReminder(worker,item));}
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
    if(data.get("action")==="remove" && !confirm("Remove this requirement? Its previous dates will be retained if reassigned."))return;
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
