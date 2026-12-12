"use client";

import { useActionState } from "react";
import { inputClass, NewPasswordFields, submitClass } from "@/app/login/fields";
import { finishSetup, verifyCode } from "./actions";

export function CodeForm() {
  const [error, submit, pending] = useActionState(verifyCode, null);
  return (
    <form action={submit} className="mt-6 space-y-5">
      <label className="block text-sm font-semibold">
        One-time owner code
        <input name="code" type="password" autoComplete="one-time-code" autoCapitalize="none" spellCheck={false}
          required maxLength={100} className={inputClass} />
      </label>
      {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
      <button type="submit" disabled={pending} className={submitClass}>{pending ? "Verifying…" : "Verify code"}</button>
    </form>
  );
}

export function SetPasswordForm({ email }: { email: string }) {
  const [error, submit, pending] = useActionState(finishSetup, null);
  return (
    <form action={submit} className="mt-6 space-y-5">
      <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
      <NewPasswordFields />
      {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
      <button type="submit" disabled={pending} className={submitClass}>
        {pending ? "Saving…" : "Save password and open CRM"}
      </button>
    </form>
  );
}
