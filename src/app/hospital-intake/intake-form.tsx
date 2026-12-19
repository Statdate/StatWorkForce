"use client";
import {useEffect,useState,useTransition} from "react";
import {available,respond} from "./actions";
import {groups,required} from "./fields";

export function IntakeForm(){
  const [state,set]=useState("Checking your invitation…"),[busy,start]=useTransition();
  const [error,warn]=useState("");
  useEffect(()=>{
    const key=location.hash.slice(1);
    available(key).then(ok=>set(ok?"open":"Open your newest invitation. This link is missing, expired or already used.")).catch(()=>set("Please reload to check the link."));
  },[]);
  if(state!=="open")return <p role="status" className="mt-6 rounded-xl bg-white p-6">{state==="received"?"Thank you. Stat Workforce received your profile for review. No staffing order was placed.":state}</p>;
  return <form onSubmit={e=>{
    e.preventDefault();
    const data=new FormData(e.currentTarget);
    start(async()=>{
      const result=await respond(location.hash.slice(1),data).catch(()=>"Could not confirm receipt. Check your connection and try again.");
      if(result==="received"){set(result);window.scrollTo(0,0);}else warn(result);
    });
  }}>
    <p className="my-4 text-sm text-slate-700">Use business information only. Leave out patient names, medical records and passwords. Required fields have an asterisk.</p>
    {groups.map(([title,fields],index)=><section key={title} className="mb-4 rounded-2xl bg-white p-5 shadow-sm sm:p-7">
      <h2 className="mb-4 flex items-center gap-3 text-lg font-bold"><span className="grid size-8 place-items-center rounded-full bg-teal-50 text-sm text-teal-900">{index+1}</span>{title}</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        {fields.map(([name,label,max,type])=>{
          const props={name,required:required.has(name),maxLength:max,className:"mt-1.5 block w-full rounded-lg border border-slate-300 p-3 text-base font-normal focus:outline-teal-700"};
          return <label key={name} className={"min-w-0 text-sm font-semibold "+(type==="textarea"?"sm:col-span-2":"")}><span className={props.required?"after:text-red-800 after:content-['*']":""}>{label}</span>
            {type==="textarea"?<textarea {...props} rows={3}/>:<input {...props} type={type??"text"} placeholder={type==="url"?"https://":name==="state"?"CA":undefined}/>}
          </label>;
        })}
      </div>
    </section>)}
    {error&&<p className="mb-3 text-red-900" role="alert">{error}</p>}
    <button disabled={busy} className="w-full rounded-xl bg-[#8b1020] p-4 font-semibold text-white">{busy?"Submitting…":"Submit hospital profile"}</button>
    <p className="mt-3 text-center text-xs text-slate-600">For review only. This does not create a contract or a staffing order.</p>
  </form>;
}
