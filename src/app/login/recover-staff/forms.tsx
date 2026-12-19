"use client";
import {useActionState} from "react";
import {issue,reset} from "./actions";
import {NewPasswordFields,inputClass,submitClass} from "../fields";

export function RecoveryForm({id}:{id:string}){
  const [message,action,busy]=useActionState(issue.bind(null,id),"");
  return <details className="my-3 text-sm">
    <summary className="cursor-pointer font-semibold text-teal-900">Forgot badge password?</summary>
    <form action={action} className="mt-2 max-w-md space-y-3">
      <p>Verify the employee’s identity and address first. This gives the recipient access to the existing staff account. The link expires in 30 minutes or when this invitation changes.</p>
      <label>Recovery email<input name="email" type="email" autoComplete="off" required className={inputClass}/></label>
      <button disabled={busy} className={submitClass}>Send staff reset link</button>
      <p role="status">{message}</p>
    </form>
  </details>;
}

export function ResetForm(){
  const [message,action,busy]=useActionState(reset,"");
  if(message==="saved")return <p role="status">Password saved. Open your most recent staff activation email and enter the new password to finish switching to email.</p>;
  return <form className="space-y-4" action={data=>{
    data.set("token",window.location.hash.slice(1));
    action(data);
  }}>
    <NewPasswordFields/>
    <button disabled={busy} className={submitClass}>Save staff password</button>
    <p role="status">{message}</p>
  </form>;
}
