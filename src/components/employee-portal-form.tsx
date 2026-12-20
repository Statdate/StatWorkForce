"use client";
import {useRef,useState,type ReactNode} from "react";
import {useRouter} from "next/navigation";
export function PortalForm({children,action,submit="Submit",confirmText,reset=true,className="space-y-4",success="Saved successfully."}:{children:ReactNode;action:string;submit?:string;confirmText?:string;reset?:boolean;className?:string;success?:string}){
  const [pending,setPending]=useState(false),[result,setResult]=useState<{ok:boolean;text:string}|null>(null);
  const key=useRef(""),busy=useRef(false),router=useRouter();
  return <form className={className} onSubmit={async e=>{
    e.preventDefault();if(busy.current)return;
    if(confirmText&&!window.confirm(confirmText))return;
    const form=e.currentTarget,body=new FormData(form);body.set("action",action);
    if(!key.current)key.current=crypto.randomUUID();
    body.set("submissionKey",key.current);busy.current=true;setPending(true);setResult(null);
    try{
      const r=await fetch("/api/employee/portal",{method:"POST",headers:{"x-employee-portal":"1"},body,credentials:"same-origin"});
      const data=await r.json();
      if(!r.ok)throw Error(data.error||"Unable to save.");
      key.current="";setResult({ok:true,text:success});if(reset)form.reset();router.refresh();
    }catch(err){setResult({ok:false,text:err instanceof Error?err.message:"Unable to confirm. Refresh and check."});}
    finally{busy.current=false;setPending(false);}
  }}><fieldset disabled={pending} className="space-y-3">{children}<button type="submit" className="rounded-lg bg-[#8b1020] px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-900 disabled:opacity-50">{pending?"Saving…":submit}</button></fieldset>{result&&<p role={result.ok?"status":"alert"} className={"rounded-lg px-3 py-2 text-sm "+(result.ok?"bg-teal-50 text-teal-950":"bg-red-50 text-red-900")}>{result.text}</p>}</form>;
}
