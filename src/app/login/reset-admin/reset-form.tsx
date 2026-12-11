"use client";

import { useActionState } from "react";
import { resetAdminPassword } from "./actions";

const inputStyle = "mt-2 min-h-12 w-full rounded-lg border border-slate-400 bg-white px-3 py-2 text-base text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700";

export function ResetForm() {
  const [error, action, pending] = useActionState(resetAdminPassword, null);

  return (
    <form action={action} className="mt-6 space-y-5">
      <label className="block text-sm font-semibold">
        Recovery code
        <input name="code" type="password" autoComplete="off" spellCheck={false} required maxLength={64} className={inputStyle} />
      </label>
      <label className="block text-sm font-semibold">
        New password
        <input name="password" type="password" autoComplete="new-password" required minLength={15} maxLength={72} className={inputStyle} aria-describedby="password-hint" />
      </label>
      <p id="password-hint" className="text-sm text-slate-600">Use at least 15 characters. A passphrase or a password manager works well.</p>
      <label className="block text-sm font-semibold">
        Confirm new password
        <input name="confirmation" type="password" autoComplete="new-password" required minLength={15} maxLength={72} className={inputStyle} />
      </label>
      {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
      <button disabled={pending} className="min-h-12 w-full rounded-lg bg-teal-800 px-4 py-3 font-semibold text-white hover:bg-teal-900 disabled:opacity-70">
        {pending ? "Saving…" : "Reset password and sign in"}
      </button>
    </form>
  );
}
