"use client";

import { useActionState } from "react";
import { setupAgencyOwner } from "./actions";

const inputClass = "mt-1 block min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20";

export function OwnerSetupForm() {
  const [state, action, pending] = useActionState(setupAgencyOwner, undefined);
  return (
    <form action={action} className="mt-6 space-y-4">
      <div>
        <label htmlFor="setupToken" className="block text-sm font-semibold">One-time setup token</label>
        <input id="setupToken" name="setupToken" type="password" autoComplete="off" required className={inputClass} />
        {state?.errors?.setupToken?.map((error) => <p key={error} className="mt-1 text-sm text-red-700">{error}</p>)}
      </div>
      <div>
        <label htmlFor="password" className="block text-sm font-semibold">Choose a password</label>
        <input id="password" name="password" type="password" autoComplete="new-password" minLength={14} maxLength={128} required className={inputClass} />
        <p className="mt-1 text-xs text-slate-500">Use at least 14 characters.</p>
        {state?.errors?.password?.map((error) => <p key={error} className="mt-1 text-sm text-red-700">{error}</p>)}
      </div>
      <div>
        <label htmlFor="confirmPassword" className="block text-sm font-semibold">Confirm password</label>
        <input id="confirmPassword" name="confirmPassword" type="password" autoComplete="new-password" minLength={14} maxLength={128} required className={inputClass} />
        {state?.errors?.confirmPassword?.map((error) => <p key={error} className="mt-1 text-sm text-red-700">{error}</p>)}
      </div>
      {state?.message && <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{state.message}</p>}
      <button type="submit" disabled={pending} className="min-h-11 w-full rounded-lg bg-teal-800 px-4 py-2 font-semibold text-white hover:bg-teal-900 disabled:opacity-60">
        {pending ? "Creating owner account…" : "Create owner account"}
      </button>
    </form>
  );
}
