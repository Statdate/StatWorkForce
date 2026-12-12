"use client";

import { useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";

export function RefreshBoard(){
  const router=useRouter();
  const [pending,run]=useTransition();
  useEffect(()=>{
    function onReturn(){
      if(document.visibilityState==="visible" && !document.querySelector("form:focus-within, form[aria-busy=true], dialog[open]")) router.refresh();
    }
    document.addEventListener("visibilitychange",onReturn);
    return ()=>document.removeEventListener("visibilitychange",onReturn);
  },[router]);
  return <button className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-teal-800 hover:border-teal-700"
    disabled={pending} onClick={()=>run(()=>router.refresh())}>{pending?"Refreshing…":"Refresh"}</button>;
}
