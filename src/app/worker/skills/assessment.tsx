"use client";

import {useState,useRef,useTransition} from "react";
import {declaration,levels,sections,sectionStart,sectionForItem} from "@/lib/skills";
import {saveSkills} from "./actions";

export function Assessment({id,code,revision,initial,version,name}:{id:string;code:string;revision:number;initial:number[];version:string;name:string}){
  const groups=sections(code,revision);
  const [ratings,set]=useState(initial),[stamp,update]=useState(version);
  const [index,go]=useState(()=>sectionForItem(groups,initial.indexOf(-1)));
  const [message,tell]=useState(""),[attest,sign]=useState(false),[busy,start]=useTransition();
  const top=useRef<HTMLDivElement>(null);
  const count=ratings.filter(n=>n>=0).length;
  const offset=sectionStart(groups,index);
  const complete=count===ratings.length;
  function save(next:number,submit=false){
    start(async()=>{
      try{
        const result=await saveSkills({id,ratings,version:stamp,attest:submit});
        if(!result.version){tell(result.error??"Could not save.");return;}
        update(result.version);tell(submit?"Submitted.":"Progress saved.");
        if(index!==next){go(next);top.current?.scrollIntoView({block:"start"});}
      }catch{tell("Save unconfirmed. Keep this page open and retry.");}
    });
  }
  return <div ref={top} className="mt-4 scroll-mt-4 text-sm">
    <p className="flex justify-between font-semibold"><span>Section {index+1} of {groups.length}</span>{count} / {ratings.length} rated</p>
    <progress aria-label="Skills completed" className="my-2 h-2 w-full accent-teal-700" value={count} max={ratings.length}/>
    <fieldset disabled={busy} className="min-w-0">
      <select aria-label="Section" className="mb-3 w-full rounded-lg border border-slate-300 bg-white p-3 font-semibold" value={index} onChange={e=>save(+e.target.value)}>
        {groups.map((g,i)=><option key={g.title} value={i}>{i+1}. {g.title} ({ratings.slice(sectionStart(groups,i),sectionStart(groups,i)+g.items.length).filter(v=>v>=0).length}/{g.items.length})</option>)}
      </select>
      <div className="sticky top-0 z-10 rounded-lg bg-[#12293e] p-3 text-xs leading-5 text-white">
        0 None · 1 Needs help · 2 Minimal help · 3 Independent · 4 Can teach
        <details><summary className="cursor-pointer text-teal-200">Full rating scale</summary>{levels.map((l,i)=><p key={i}>{i} · {l}</p>)}</details>
      </div>
      {groups[index].items.map((label,j)=>{
        const pos=offset+j;
        return <div key={pos} role="group" aria-label={label} className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 py-3">
          <strong className="font-medium">{label}</strong>
          <div className="flex gap-1">{levels.map((text,k)=><button key={k} title={text} aria-label={label+" · "+k} aria-pressed={ratings[pos]===k}
            className="size-10 cursor-pointer rounded-lg border border-slate-200 font-bold aria-pressed:border-teal-800 aria-pressed:bg-teal-800 aria-pressed:text-white"
            onClick={()=>{set(ratings.map((v,i)=>i===pos?k:v));sign(false);tell("Unsaved changes");}}>{k}</button>)}</div>
        </div>;
      })}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 font-semibold">
        {index>0&&<button onClick={()=>save(index-1)}>Back</button>}
        <button className="text-teal-800 underline" onClick={()=>save(index)}>Save progress</button>
        {index<groups.length-1?<button className="rounded-lg bg-slate-900 px-4 py-3 text-white" onClick={()=>save(index+1)}>Save &amp; next</button>:
          !complete&&<button onClick={()=>save(sectionForItem(groups,ratings.indexOf(-1)))}>First unanswered →</button>}
      </div>
      {complete&&<div className="mt-5 space-y-3 rounded-xl bg-teal-50 p-4">
        <label className="block"><input type="checkbox" checked={attest} onChange={e=>sign(e.target.checked)}/> {declaration}</label>
        <p>Electronic signature · {name}</p>
        <button disabled={!attest} className="rounded-lg bg-[#8b1020] px-5 py-3 font-bold text-white disabled:opacity-40" onClick={()=>save(index,true)}>Sign &amp; submit</button>
      </div>}
    </fieldset>
    <p role="status" className="mt-2 font-semibold">{busy?"Saving…":message}</p>
  </div>;
}
