"use client";

import { useActionState } from "react";
import { runDeliveryCheck } from "./test-mail";

export function MailCheck(){
  const [message,submit,pending]=useActionState(runDeliveryCheck,"");
  return <details className="mt-4 border-t border-slate-100 pt-3 text-sm text-slate-700">
    <summary className="cursor-pointer font-semibold text-teal-900">Check invitation email</summary>
    <p className="my-2">Send a delivery test to support@statworkforce.com without adding an employee.</p>
    <form action={submit}>
      <button disabled={pending} className="min-h-10 rounded-lg border border-slate-300 px-3 font-semibold disabled:opacity-60">
        {pending?"Checking…":"Send test email"}
      </button>
    </form>
    {message && <p role="status" className="mt-2 rounded-lg bg-slate-50 p-3">{message}</p>}
  </details>;
}
