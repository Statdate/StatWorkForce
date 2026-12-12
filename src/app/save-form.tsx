"use client";

import { useState, useTransition, type ReactNode } from "react";

export function SaveForm({action, children, className}: {
  action: (data: FormData) => Promise<{error: string} | void>;
  children: ReactNode; className: string;
}) {
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  return <form aria-busy={pending} onSubmit={e=>{
    e.preventDefault();
    if (pending) return;
    const form = e.currentTarget;
    const data = new FormData(form);
    setError("");
    start(async()=>{
      const result = await action(data);
      if (result?.error) setError(result.error);
      else form.reset();
    });
  }}>
    <fieldset className={className + " min-w-0 disabled:opacity-70"} disabled={pending}>{children}</fieldset>
    {pending && <p role="status" className="mt-3 text-sm text-teal-900">Saving…</p>}
    {error && <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-900">{error}</p>}
  </form>;
}
