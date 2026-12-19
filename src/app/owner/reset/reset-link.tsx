"use client";

import { useActionState } from "react";
import { submitClass } from "@/app/login/fields";
import { verifyCode } from "../setup/actions";

export function ResetLink() {
  const [error, submit, pending] = useActionState(async (state: string | null) => {
    // Fragments stay out of server access logs. Exchange only after a click.
    const grant = window.location.hash.slice(1);
    if (!grant.startsWith("mail.")) return "Open the full link from your reset email.";
    const data = new FormData();
    data.set("code", grant);
    window.history.replaceState(window.history.state, "", window.location.pathname);
    return verifyCode(state, data);
  }, null);
  return (
    <form action={submit} className="mt-5 space-y-5">
      <p className="text-sm leading-6 text-slate-600">Continue to verify your link and choose a new password.</p>
      {error ? <p role="alert" className="text-sm text-red-800">{error}</p> :
        <button type="submit" disabled={pending} className={submitClass}>
          {pending ? "Verifying…" : "Continue to reset password"}
        </button>}
    </form>
  );
}
