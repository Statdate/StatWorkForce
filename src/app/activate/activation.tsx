"use client";

import {ForgotStaff} from "../login/recover-staff/forms";
import Link from "next/link";
import { useState,useSyncExternalStore,useTransition } from "react";
import { activateStaff,type Outcome } from "../enrollment";
import { inputClass,NewPasswordFields,PasswordField,submitClass } from "../login/fields";

function subscribe(callback:()=>void){
  window.addEventListener("hashchange",callback);
  return ()=>window.removeEventListener("hashchange",callback);
}
export function Activation(){
  const hash=useSyncExternalStore(subscribe,()=>location.hash,()=>null);
  const [state,set]=useState<Outcome>({});
  const [pending,run]=useTransition();
  const parts=/^#(migrate|confirm|setup)\.([A-Za-z0-9_-]{43})$/.exec(hash??"");
  const applied=parts?.[1]!=="setup";
  return <>
    <h1 className="text-3xl font-bold">Activate your staff account</h1>
    {hash!==null && !parts && <p className="my-4">Open the complete link in your invitation or contact support@statworkforce.com.</p>}
    {parts && <form className="mt-5 space-y-4" onSubmit={e=>{
      e.preventDefault();
      const data=new FormData(e.currentTarget);
      data.set("token",parts[2]);
      run(async()=>set(await activateStaff({},data)));
    }}>
      <p className="text-sm leading-6 text-slate-600">Use the email address where you received this invitation. {parts[1]==="migrate"?"Use your current staff password, including any recent reset. Your invitation email may differ from your recovery email.":applied?"Enter your signup password to confirm your email.":"Choose a password to finish setting up your login."}</p>
      <label className="block text-sm font-semibold">Staff email<input className={inputClass} name="email" type="email" autoComplete="username" maxLength={254} required/></label>
      {applied?<PasswordField name="password" label="Password"/>:<NewPasswordFields/>}
      {state?.error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-900">{state.error}</p>}
      <button disabled={pending} className={submitClass}>{pending?"Activating…":"Activate & sign in"}</button>
    </form>}
    <ForgotStaff/>
    <Link className="mt-6 text-sm font-semibold text-teal-900 underline" href="/login/staff">Already activated? Sign in</Link>
  </>;
}
