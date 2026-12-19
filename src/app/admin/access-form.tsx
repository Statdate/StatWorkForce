"use client";

import { useActionState, type ReactNode } from "react";
import { issueAccess } from "./access";

export function AccessForm({ kind, client, account, children }: { kind: "hospital" | "demo" | "link"; account?:string; client?: string; children?: ReactNode }) {
  const [state, submit, pending] = useActionState(issueAccess, undefined);
  return <div className="my-3 text-sm">
    {!state?.logins && <form action={submit} className="flex flex-wrap items-end gap-3">
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="client" value={client ?? ""} />
      {kind!=="demo"&&<label className="min-w-0 grow font-semibold">Hospital login email
        <input type="email" name="email" autoComplete="off" maxLength={254} required className="mt-1 block w-full rounded-lg border border-slate-300 bg-white p-2.5"/>
      </label>}
      {account&&<input type="hidden" name="account" value={account}/>}
      {children}
      <button disabled={pending} className="cursor-pointer rounded-lg bg-slate-900 px-4 py-2.5 font-semibold text-white disabled:opacity-50">
        {pending ? "Preparing…" : kind === "demo" ? "Show demo logins" : kind==="link"?"Save login email":"Create hospital login"}
      </button>
    </form>}
    {state && <div className="mt-3 space-y-3 rounded-xl bg-slate-100 p-4 print:hidden" role="status">
      <p>{state.message}</p>
      {state.logins?.map(login => <div key={login.identifier} className="grid gap-2 rounded-lg bg-white p-4 sm:grid-cols-[1fr_auto_auto] sm:gap-6">
        <strong>{login.name}</strong>
        <div>{login.identifier.includes("@")?"Email":"Staff badge"} <code className="block break-all select-all">{login.identifier}</code></div>
        <div>Password <code className="block select-all break-all">{login.password}</code></div>
      </div>)}
      {state.logins && <button type="button" className="mt-2 min-h-10 rounded-lg bg-slate-900 px-4 text-white" onClick={()=>{window.location.reload();}}>{kind==="demo"?"Hide logins":"Done · refresh records"}</button>}
    </div>}
  </div>;
}
