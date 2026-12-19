"use client";
import {useActionState,useSyncExternalStore} from "react";
import Link from "next/link";
import {issue,reset,requestReset,authorizeRecovery} from "./actions";
import {NewPasswordFields,inputClass,submitClass} from "../fields";

export function RecoveryForm({id,email,allowed}:{id:string;email:string;allowed:boolean}){
  const [status,enable,busyEnabling]=useActionState<string>(authorizeRecovery.bind(null,id,email),"");
  const [message,action,busy]=useActionState(issue.bind(null,id),"");
  return <details className="my-3 text-sm">
    <summary className="cursor-pointer font-semibold text-teal-900">Forgot badge password?</summary>
    {allowed||status?<p role="status">{status||"Email recovery enabled."}</p>:<form action={enable} className="my-3">
      <p>Only enable after verifying this address belongs to the employee. It grants password reset and activation for the existing account.</p>
      <button disabled={busyEnabling} className="py-3 font-semibold text-teal-900 underline">Enable self-service for {email}</button>
    </form>}
    <form action={action} className="mt-2 max-w-md space-y-3">
      <p>Verify the employee’s identity and address first. This gives the recipient access to the existing staff account. The link expires in 30 minutes or when this invitation changes.</p>
      <label>Recovery email<input name="email" type="email" autoComplete="off" required className={inputClass}/></label>
      <button disabled={busy} className={submitClass}>Send staff reset link</button>
      <p role="status">{message}</p>
    </form>
  </details>;
}

function subscribe(update:()=>void){
  window.addEventListener("hashchange",update);
  return ()=>window.removeEventListener("hashchange",update);
}
export function ResetForm(){
  const hash=useSyncExternalStore(subscribe,()=>window.location.hash,()=>"");
  return <PasswordReset key={hash} token={hash.slice(1)}/>;
}
function PasswordReset({token}:{token:string}){
  const [message,action,busy]=useActionState(reset,"");
  if(message==="ready"||message==="pending")return <div className="space-y-5">
    <p role="status">{message==="ready"?"Password saved. Your staff login is ready. No activation link needed.":"Password saved. Your application is still awaiting review."}</p>
    <Link href="/login/staff" className="block rounded-xl bg-teal-900 p-4 text-center font-semibold text-white">Sign in with your staff email</Link>
  </div>;
  if(message==="saved")return <p role="status">Password saved. Open your most recent staff activation email and enter the new password to finish switching to email.</p>;
  return <form className="space-y-4" action={data=>{
    data.set("token",token);
    action(data);
  }}>
    <NewPasswordFields/>
    <button disabled={busy} className={submitClass}>Save staff password</button>
    <p role="status">{message}</p>
  </form>;
}

export function ForgotStaff(){
  const [message,action,pending]=useActionState(requestReset,"");
  return <details className="mt-4 rounded-xl border border-teal-100 bg-teal-50 px-4 text-sm text-teal-950">
    <summary className="cursor-pointer py-3 font-semibold">Forgot your password?</summary>
    <form className="space-y-3 pb-4" action={action}>
      <p>Use your staff sign-in email or the address on your latest invitation.</p>
      <label className="block font-semibold">Email for password reset<input type="email" name="email" autoComplete="email" required maxLength={254} className={inputClass+" bg-white"}/></label>
      <button disabled={pending} className={submitClass}>Email me a reset link</button>
      <p role="status">{message}</p>
      <p>Badge only or no email after a few minutes? <a className="underline" href="mailto:support@statworkforce.com">Contact support</a>.</p>
    </form>
  </details>;
}
