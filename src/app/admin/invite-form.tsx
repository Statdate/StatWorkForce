"use client";

import { useState,useTransition,type ReactNode } from "react";
import { inviteStaff,type Outcome } from "../enrollment";

export function InviteForm({id,label,children}:{id?:string;label:string;children?:ReactNode}){
  const [state,set]=useState<Outcome>({});
  const [pending,run]=useTransition();
  const [copied,copy]=useState(false);
  return <div className="mt-3 text-sm">
    <form onSubmit={e=>{
      e.preventDefault();
      const form=e.currentTarget, data=new FormData(form);
      copy(false);set({});
      run(async()=>{
        const result=await inviteStaff({},data);
        set(result);
        if(!result.error)form.reset();
      });
    }}>
      <fieldset disabled={pending} className="flex min-w-0 flex-wrap items-end gap-3 font-semibold">
        {id && <input type="hidden" name="request" value={id}/>}
        {children}
        <button className="min-h-11 rounded-lg bg-[#8b1020] px-4 py-2 text-white disabled:opacity-60">{pending?"Preparing invitation…":label}</button>
      </fieldset>
    </form>
    {state.error && <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-red-900">{state.error}</p>}
    {state.message && <div role="status" className={"mt-3 rounded-lg p-3 print:hidden "+(state.link?"bg-amber-50 text-amber-950":"bg-teal-50 text-teal-950")}>
      <p>{state.message}</p>
      {state.link && <div className="mt-3 flex flex-wrap items-center gap-3">
        <input aria-label="Private activation link" className="min-w-0 grow rounded-lg border border-amber-200 bg-white p-2" readOnly onFocus={e=>e.target.select()} value={state.link}/>
        <button className="font-semibold underline" onClick={async()=>{try{await navigator.clipboard.writeText(state.link!);copy(true);}catch{copy(false);}}}>{copied?"Copied":"Copy private link"}</button>
        <button className="font-semibold underline" onClick={()=>set({})}>Hide</button>
      </div>}
    </div>}
  </div>;
}
