"use client";

import { useActionState } from "react";
import { consent } from "@/lib/declination";
import { sign } from "./actions";

export function Signature({id,stamp,name,snapshot}:{id:string;stamp:string;name:string;snapshot:string}) {
  const [message,submit,pending]=useActionState(sign.bind(null,id),"");
  return <form action={submit} className="mt-6 space-y-4 border-t border-slate-200 pt-5 print:hidden">
    <input type="hidden" name="stamp" value={stamp}/><input type="hidden" name="snapshot" value={snapshot}/>
    <label className="flex items-start gap-3"><input required type="checkbox" name="agree" value="yes" className="mt-1 size-5 shrink-0 accent-teal-800"/>{consent}</label>
    <label className="block font-semibold">Electronic signature
      <input required autoComplete="off" name="signature" placeholder={name} className="mt-1 block w-full rounded-lg border border-slate-400 p-3"/>
    </label>
    <p className="text-sm">Type {name}. The portal will record the date and time.</p>
    {message&&<p role="alert" className="text-red-800">{message}</p>}
    <button className="rounded-lg bg-teal-900 px-5 py-3 font-semibold text-white" disabled={pending}>{pending?"Saving…":"Sign and submit"}</button>
  </form>;
}
export function Print(){return <button className="mt-3 font-semibold text-teal-800 underline print:hidden" onClick={()=>window.print()}>Print or save PDF</button>}
