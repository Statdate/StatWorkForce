"use client";
import {useState,useTransition} from "react";
import {manageSkills} from "../../worker/skills/actions";

export function SkillButton({workerId,code,demo,id,action,label}:{workerId:string;code:string;demo:boolean;id?:string;action:string;label:string}){
  const [busy,start]=useTransition(),[message,set]=useState("");
  return <div>
    <button className="min-h-10 cursor-pointer rounded-lg bg-teal-50 px-3 text-sm font-semibold text-teal-900 hover:bg-teal-100 disabled:opacity-50" disabled={busy}
      onClick={()=>{
        if(action==="cancel"&&!confirm("Withdraw this unfinished assessment?"))return;
        if(action==="reassess"&&!confirm("Keep this submission in history and request a new assessment?"))return;
        start(async()=>{
          try {set(await manageSkills({workerId,code,demo,id,action}));}
          catch {set("Refresh to check whether the change saved.");}
        });
      }}>{busy?"Working…":label}</button>
    {message&&<p role="status" className="mt-1 text-xs font-medium">{message}</p>}
  </div>;
}
export function PrintReport(){
  return <button onClick={()=>window.print()} className="rounded-lg bg-slate-900 px-4 py-3 text-sm font-bold text-white print:hidden">Print / Save PDF</button>;
}
