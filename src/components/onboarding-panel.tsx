"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import Link from "next/link";
import type {OnboardingView} from "@/lib/data/onboarding";

const button="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-50";
export function OnboardingPanel({worker}:{worker?:string}){
  const [order,choose]=useState("");
  const [view,set]=useState<OnboardingView|null>(null);
  const [message,report]=useState("");
  const [busy,lock]=useState(false);
  const seq=useRef(0);
  const writing=useRef(false);
  const url="/api/employee/onboarding?"+new URLSearchParams({order,...(worker?{worker}:{})});
  const refresh=useCallback(async(body?:object)=>{
    if(writing.current)return;
    const ticket=++seq.current;
    if(body){writing.current=true;lock(true);}
    try{
      const res=await fetch(url,{cache:"no-store",...(body?{method:"POST",headers:{"Content-Type":"application/json","x-onboarding":"1"},body:JSON.stringify(body)}:{})});
      const data=await res.json();
      if(ticket!==seq.current)return;
      if(!res.ok){set(null);report(data.error||"Refresh onboarding.");return;}
      set(data);report(body?"Saved.":"");
    }catch{if(ticket===seq.current){set(null);report("Unable to sync onboarding. Retry.");}}
    finally{if(body){writing.current=false;lock(false);}}
  },[url]);
  useEffect(()=>{
    const load=()=>{if(!document.hidden)void refresh();};
    const first=setTimeout(load,0),timer=setInterval(load,30000);
    window.addEventListener("focus",load);
    return ()=>{clearTimeout(first);clearInterval(timer);window.removeEventListener("focus",load);};
  },[refresh]);
  const count=view?.stages.filter(s=>s.done).length??0;
  const next=view?.stages.find(s=>!s.done);
  return <section className="my-4 rounded-2xl border border-slate-200 bg-white p-4 text-slate-900 shadow-sm" aria-label="Onboarding">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-lg font-bold">Onboarding {view?"· "+count+" of "+view.stages.length:""}</h2>
      <button type="button" className={button} disabled={busy} onClick={()=>void refresh()}>Refresh</button>
    </div>
    <p role="status" className="text-sm">{message}</p>
    {view||order?<select aria-label="Onboarding assignment" className="my-2 w-full rounded-lg border border-slate-300 bg-white p-2 text-sm" value={order} disabled={busy}
      onChange={e=>{seq.current++;set(null);choose(e.target.value);}}>
      <option value="">General onboarding</option>
      {!view&&order?<option value={order}>Assignment</option>:null}
      {view?.orders.map(o=><option key={o.id} value={o.id}>{o.label}</option>)}
    </select>:null}
    {view?<><progress className="w-full accent-teal-700" max={view.stages.length} value={count} aria-label="Completed steps"/>
    <p className="my-2 text-sm font-semibold">{next?"Next · "+next.title+" · "+next.owner:"Eligible for this assignment. Confirm your booking separately."}</p>
    <details><summary className="cursor-pointer py-2 font-semibold text-teal-800">Review steps and deadlines</summary>
    {view.stages.map((s,i)=><div key={s.key+order} className="border-t border-slate-200 py-3">
      <div className="flex flex-wrap justify-between gap-2"><strong>{i+1}. {s.title}</strong>
      <span className={s.done?"text-teal-800":"text-amber-900"}>{s.state}</span></div>
      <p className="text-sm text-slate-600">{s.owner}{s.due&&!s.done?" · Due "+s.due:""}</p>
      <p className="my-1 text-sm">{s.info}</p>
      <div className="flex flex-wrap items-center gap-2">
      {s.actions.map(a=><button key={a.id} type="button" className={button} disabled={busy}
        onClick={()=>{if(window.confirm(a.label+"? "+s.title+(s.scope?" · "+view.orders.find(o=>o.id===order)?.label:"")))void refresh({step:s.key,action:a.id,version:view.version});}}>{a.label}</button>)}
      {s.dateAllowed?<form key={s.due} className="flex flex-wrap gap-2" onSubmit={e=>{e.preventDefault();void refresh({step:s.key,action:"date",due:new FormData(e.currentTarget).get("due"),version:view.version});}}>
        <input aria-label={s.title+" deadline"} className="rounded-lg border px-2 text-sm" type="date" name="due" defaultValue={s.due}/>
        <button className={button} disabled={busy}>Save date</button></form>:null}</div>
    </div>)}
    <div className="flex flex-wrap gap-3 text-sm font-semibold text-teal-800">
      <Link href={worker?"/admin/employee-portal":"/worker/portal/resources#documents"}>Documents</Link>
      <Link href={worker?"/admin/staff/"+worker+"/skills":"/worker/skills"}>Skills</Link>
      {!worker?<Link href="/worker/credentials">Credentials</Link>:null}
    </div>
    <details className="mt-3"><summary>Recent activity</summary>{view.history.map((e,i)=><p key={i} className="py-1 text-sm">{new Date(e.at).toLocaleString()} · {e.by} · {e.step} · {e.action}</p>)}</details>
    </details></>:null}
  </section>;
}
