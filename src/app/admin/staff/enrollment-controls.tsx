"use client";
import { useState, useTransition } from "react";
import { manageEnrollment } from "../../enrollment";

export function EnrollmentControls({id,application,invited,declined}:{id:string;application:boolean;invited?:boolean;declined?:boolean}) {
  const [busy,start]=useTransition(), [error,set]=useState("");
  const actions=[
    ...(declined?[["restore","Restore","Return this application to review?"]]:application?[["decline","Decline","Move to Declined and invalidate any invitation? You can restore it later."]]:[]),
    ...(application&&invited?[["revoke","Revoke link","Invalidate this link and keep the application?"]]:[]),
    ["delete",application?"Delete application":"Remove invitation","Permanently delete this "+(application?"application":"invitation")+" and invalidate its link? This cannot be undone. Existing staff accounts stay unchanged."],
  ];
  return <div className="mt-2 flex flex-wrap gap-x-5 text-sm">
    {actions.map(([key,label,question])=><button key={key} type="button" disabled={busy}
      className={"min-h-10 cursor-pointer font-semibold hover:underline "+(key==="delete"?"text-red-800":"text-slate-700")}
      onClick={()=>{
        if(!confirm(question+" No email will be sent."))return;
        start(async()=>{
          try {if(!await manageEnrollment(id,key)) set("Record changed. Refresh to review.");}
          catch {set("Couldn’t confirm the change. Refresh to check.");}
        });
      }}>{label}</button>)}
    {error&&<p role="alert">{error}</p>}
  </div>;
}
