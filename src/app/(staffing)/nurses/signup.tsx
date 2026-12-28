"use client";

import Link from "next/link";
import { useState,useTransition,type ReactNode } from "react";
import { NewPasswordFields,inputClass,submitClass } from "../../login/fields";
import { applyForWork,type Outcome } from "../../enrollment";

export function Signup({children,referral,job}:{children:ReactNode;referral?:string;job?:string}){
  const [state,set]=useState<Outcome>({});
  const [pending,run]=useTransition();
  if(state.message)return <div role="status" className="mt-5 space-y-4 rounded-xl bg-teal-50 p-5 text-sm leading-6 text-teal-950">
    <p>{state.message}</p><Link className="block font-bold underline" href="/login/staff">Check application status</Link>
  </div>;
  return <form className="mt-5 space-y-4 text-sm font-semibold text-slate-900" onSubmit={e=>{
    e.preventDefault();
    const data=new FormData(e.currentTarget);
    run(async()=>set(await applyForWork({},data)));
  }}>
    {job&&<input type="hidden" name="job" value={job}/>}
    <div className="grid gap-3 sm:grid-cols-2">
      <label>First name<input name="firstName" autoComplete="given-name" className={inputClass} maxLength={60} required /></label>
      <label>Last name<input name="lastName" autoComplete="family-name" className={inputClass} maxLength={60} required /></label>
    </div>
    <label className="block">Email<input type="email" name="email" autoComplete="username" className={inputClass} maxLength={254} required /></label>
    <div className="grid gap-3">{children}</div>
    <label className="block">Work preference<select className={inputClass} name="preference" defaultValue={job?"Travel":"Both"}>
      <option value="Both">Registry & travel</option><option value="Registry">Registry shifts</option><option value="Travel">Travel contracts</option>
    </select></label>
    <label className="block">Experience & preferred location (optional)<textarea className={inputClass+" py-3 font-normal"} name="notes" rows={2} maxLength={600} placeholder="PACU, 3 years • Santa Clarita"/></label>
    {referral&&<label className="block">Referral code (optional)<input name="referral" className={inputClass} maxLength={24} defaultValue={referral}/><span className="text-xs font-normal text-slate-600">Leave this blank if you do not wish to be counted as a referral. Only aggregate counts are shared.</span></label>}
    <input type="text" name="website" tabIndex={-1} autoComplete="off" hidden/>
    <NewPasswordFields/>
    <fieldset className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
      <legend className="px-1 font-bold">Email me about new openings (optional)</legend>
      <div className="flex flex-wrap gap-x-6">
        <label className="flex min-h-10 items-center gap-2"><input className="size-5 accent-teal-800" type="checkbox" name="travelAlerts" value="yes"/>Travel jobs</label>
        <label className="flex min-h-10 items-center gap-2"><input className="size-5 accent-teal-800" type="checkbox" name="registryAlerts" value="yes"/>Registry shifts</label>
      </div>
      <p className="text-xs font-normal leading-5 text-slate-600">After activation, we’ll email you when a new opening matches your role and any selected specialty. Unsubscribe anytime.</p>
    </fieldset>
    <div className="text-xs font-normal leading-5 text-slate-600">We use this email for sign-in and account updates. Please leave out patient information and personal documents. <Link href="/privacy" className="underline">Privacy policy</Link></div>
    {state.error && <div role="alert" className="rounded-lg bg-red-50 p-3 text-red-900">{state.error}</div>}
    <button className={submitClass} disabled={pending}>{pending?"Submitting…":"Create account & apply"}</button>
  </form>;
}
