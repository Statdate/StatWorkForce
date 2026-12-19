"use client";
import {useState,useTransition} from "react";
import Link from "next/link";
import {invite} from "./actions";
type Status={id:string;recipient:string;sentAt:Date|null;submittedAt:Date|null;reviewedAt:Date|null;expiresAt:Date;facilityId:string|null};
export function IntakeButton({source,email,status}:{source:string;email:string;status?:Status}){
  const [busy,start]=useTransition(),[message,set]=useState("");
  if(status?.submittedAt)return <Link className="mt-3 inline-block rounded-lg bg-teal-100 px-3 py-2 text-sm font-semibold text-teal-900" href={status.reviewedAt?"/admin/hospitals?facility="+status.facilityId:"/admin/hospitals?intake="+status.id}>{status.reviewedAt?"Profile saved · View hospital":"Review completed intake →"}</Link>;
  return <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
    <button type="button" disabled={busy} className="rounded-lg bg-teal-900 px-3 py-2 font-semibold text-white" onClick={()=>{
      if(confirm("Send a private hospital profile form to "+email+"? The link expires in seven days."+(status?" This replaces the previous link.":"")))
        start(async()=>set(await invite(source,email).catch(()=>"Check the delivery status before retrying.")));
    }}>{busy?"Sending…":status?"Resend intake form":"Send intake form"}</button>
    <span className="break-all text-xs text-slate-600">{status?status.sentAt?("Sent · Link expires "+status.expiresAt.toLocaleDateString("en-US",{timeZone:"America/Los_Angeles"})):"Delivery unconfirmed":""} {email}</span>
    {message&&<span role="status">{message}</span>}
  </div>;
}
