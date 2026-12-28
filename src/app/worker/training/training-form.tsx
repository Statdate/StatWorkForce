"use client";
import {useRef,useState,type ReactNode} from "react";
import {useRouter} from "next/navigation";
export function TrainingForm({check,action,children,submit}:{check:string;action:"quiz"|"certificate";children:ReactNode;submit:string}){
  const [busy,setBusy]=useState(false),[message,setMessage]=useState<{ok:boolean;text:string}|null>(null);
  const locked=useRef(false),router=useRouter();
  return <form className="space-y-3" onSubmit={async e=>{
    e.preventDefault();if(locked.current)return;
    const form=e.currentTarget,body=new FormData(form);
    body.set("check",check);body.set("action",action);
    locked.current=true;setBusy(true);setMessage(null);
    try{
      const response=await fetch("/api/employee/training",{method:"POST",headers:{"x-learning-action":"1"},credentials:"same-origin",body});
      const data=await response.json();
      setMessage({ok:response.ok&&data.passed!==false,text:response.ok?((data.score!==undefined?data.score+"% · ":"")+data.message):data.error||"Unable to save."});
      if(response.ok){if(action==="certificate")form.reset();router.refresh();}
    }catch{setMessage({ok:false,text:"Could not confirm submission. Refresh to check before retrying."});}
    finally{locked.current=false;setBusy(false);}
  }}>
    <fieldset disabled={busy} className="space-y-3">{children}
      <button className="rounded-lg bg-[#8b1020] px-4 py-2.5 font-semibold text-white disabled:opacity-50">{busy?"Saving…":submit}</button>
    </fieldset>
    {message&&<p role="status" className={"rounded-lg p-3 text-sm "+(message.ok?"bg-teal-50 text-teal-950":"bg-amber-50 text-amber-950")}>{message.text}</p>}
  </form>;
}
