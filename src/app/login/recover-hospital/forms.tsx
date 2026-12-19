"use client";
import {useActionState} from "react";
import Link from "next/link";
import {requestHospitalReset,resetHospital} from "./actions";
import {NewPasswordFields,inputClass,submitClass} from "../fields";

export function ForgotHospital(){
  const [message,action,pending]=useActionState(requestHospitalReset,"");
  return <details className="mt-4 rounded-xl border border-teal-100 bg-teal-50 px-4 text-sm text-teal-950">
    <summary className="cursor-pointer py-3 font-semibold">Forgot your password?</summary>
    <form className="space-y-3 pb-4" action={action}>
      <p>Enter your hospital sign-in email to get a one-time reset link.</p>
      <label className="block font-semibold">Email for password reset<input type="email" name="email" autoComplete="email" required maxLength={254} className={inputClass}/></label>
      <button disabled={pending} className={submitClass}>{pending?"Requesting link…":"Email me a reset link"}</button>
      <p role="status">{message}</p>
      <a className="block underline" href="mailto:support@statworkforce.com">Need help? Contact support</a>
    </form>
  </details>;
}

export function HospitalResetForm(){
  const [message,action,busy]=useActionState(resetHospital,"");
  if(message==="saved")return <div className="space-y-5">
    <p role="status">Password saved. Use your hospital email and new password to sign in.</p>
    <Link className="block rounded-xl bg-teal-900 p-4 text-center font-semibold text-white" href="/login">Sign in to Hospitals</Link>
  </div>;
  return <form className="space-y-4" action={data=>{
    data.set("token",window.location.hash.slice(1));
    action(data);
  }}>
    <NewPasswordFields/>
    <button disabled={busy} className={submitClass}>Save hospital password</button>
    <p role="status">{message}</p>
    <Link className="block text-sm underline" href="/login">Back to Hospitals sign-in</Link>
  </form>;
}
