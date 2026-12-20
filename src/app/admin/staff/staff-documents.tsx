"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CREDENTIAL_TYPE_OPTIONS, credentialDisplayName } from "@/lib/credential-types";
import type { CredentialType } from "@/generated/prisma/client";
import { license } from "@/lib/check-catalog";

type Existing={id:string;type:CredentialType;customName:string|null;expiration:string;issuer:string;number:string;version:string;hasFile:boolean};
type Props={worker:string;name:string;records:Existing[];checks:{id:string;name:string}[];files:{id:string;label:string;date:string}[]};
const field="mt-1 block w-full min-w-0 rounded-lg border border-slate-300 bg-white p-2.5 text-base font-normal";
const action="min-h-11 rounded-lg bg-teal-900 px-4 py-2 font-semibold text-white disabled:opacity-50";

export function StaffDocuments({worker,name,records,checks,files}:Props){
  const url="/api/admin/staff/"+worker+"/documents";
  const router=useRouter();
  const [busy,start]=useTransition();
  const [mode,setMode]=useState("");
  const [selection,choose]=useState("");
  const [message,report]=useState("");
  const record=records.find(c=>c.id===selection);
  const type=record?.type??selection;
  const credential=mode==="credential";
  function save(data:FormData){
    report("");
    const target=String(data.get("target"));
    if(target==="archive"?!confirm("Remove this file from the private list? An archived copy will be retained."):
      record?.hasFile&&!confirm("Replace this credential file for "+name+"? It will need a new review."))return;
    start(async()=>{
      try{
        const response=await fetch(url,{method:"POST",headers:{"x-staff-document":"1"},body:data});
        const result=await response.json();
        if(!response.ok){report(result.error||"Upload failed.");return;}
        report(target==="archive"?"File archived.":target==="private"?"Saved privately. Checklist status unchanged.":"Credential saved. Pending verification.");
        setMode("");choose("");router.refresh();
      }catch{report("Couldn’t confirm the change. Refresh to check before retrying.");}
    });
  }
  return <div className="my-3 space-y-2 text-sm">
    {!mode?<button type="button" className={action} disabled={busy} onClick={()=>{setMode("credential");report("");}}>Upload document</button>:
      <form className="space-y-3 rounded-xl border border-teal-200 bg-teal-50 p-3" onSubmit={e=>{e.preventDefault();save(new FormData(e.currentTarget));}}>
        <fieldset disabled={busy} className="min-w-0 space-y-3 font-semibold">
          <legend className="mb-2 font-bold">Upload for {name}</legend>
          <label className="block">Save to
            <select className={field} name="target" value={mode} onChange={e=>{setMode(e.target.value);choose("");report("");}}>
              <option value="credential">Professional credential · shared with worker</option>
              <option value="private">Private records · agency admin only</option>
            </select>
          </label>
          {credential?<p className="font-normal">For licenses and certifications only. Use Private records for health, screening or employment documents.</p>:
            <p className="font-normal">Visible only to the agency admin. Uploading does not complete a requirement or replace a signature.</p>}
          <label className="block">{credential?"Credential":"Requirement"}
            <select className={field} name={credential?"choice":"check"} required={credential} value={selection} onChange={e=>{choose(e.target.value);report("");}}>
              {credential?<><option value="">Choose a credential</option>
                {!!records.length&&<optgroup label="Update existing">{records.map(c=><option key={c.id} value={c.id}>{credentialDisplayName(c)}</option>)}</optgroup>}
                <optgroup label="Add new">{CREDENTIAL_TYPE_OPTIONS.filter(([t])=>t==="OTHER"||!records.some(c=>c.type===t)).map(([t,label])=><option value={t} key={t}>{label}</option>)}</optgroup></>:
                <><option value="">Other private document</option>{checks.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</>}
            </select>
          </label>
          <div key={mode+selection+(record?.version??"")} className="space-y-3">
            {credential&&selection&&<>
              <input type="hidden" name="type" value={type}/>
              <input type="hidden" name="id" value={record?.id??""}/>
              <input type="hidden" name="version" value={record?.version??""}/>
              {type==="OTHER"&&<label className="block">Credential name<input required readOnly={!!record} className={field} name="customName" maxLength={100} defaultValue={record?.customName??""}/></label>}
              <label className="block">Expiration date<input required type="date" name="expirationDate" className={field} defaultValue={record?.expiration}/></label>
              <label className="block">{license(type)?"License number":"Number (optional)"}<input required={license(type)} name="credentialNumber" maxLength={100} className={field} defaultValue={record?.number}/></label>
              <label className="block">Issuer (optional)<input className={field} name="issuingBody" maxLength={150} defaultValue={record?.issuer}/></label>
            </>}
            {!credential&&!selection&&<label className="block">Document name<input required name="label" className={field} maxLength={100}/></label>}
            {(!credential||selection)&&<label className="block">{record?.hasFile?"Replacement file":"Document file"}
              <input type="file" name="file" required accept=".pdf,.jpg,.jpeg,.png,.webp,.heic,.heif" className={field}/>
              <span className="font-normal text-slate-600">PDF, JPG, PNG, WebP or HEIC/HEIF · 10 MB max</span>
            </label>}
          </div>
          <div className="flex gap-4">
            <button disabled={credential&&!selection} className={action}>{busy?"Saving…":record?.hasFile?"Replace file":"Save document"}</button>
            <button type="button" onClick={()=>{setMode("");choose("");report("");}}>Cancel</button>
          </div>
        </fieldset>
      </form>}
    {message&&<p role="status" className="font-semibold">{message}</p>}
    {!!files.length&&<details className="rounded-xl bg-slate-50 p-3">
      <summary className="cursor-pointer font-semibold">Private records · {files.length}</summary>
      {files.map(f=><div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-2" key={f.id}>
        <a className="text-teal-800 underline" target="_blank" rel="noreferrer" href={url+"?file="+f.id}>{f.label} · {f.date}</a>
        <button disabled={busy} type="button" className="text-red-800" onClick={()=>{const data=new FormData();data.set("target","archive");data.set("document",f.id);save(data);}}>Archive</button>
      </div>)}
    </details>}
  </div>;
}
