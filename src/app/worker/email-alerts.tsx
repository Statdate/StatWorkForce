"use client";

import { useState, useTransition } from "react";
import { setJobAlert } from "./alert-actions";
import type { AssignmentKind } from "@/generated/prisma/client";

export function EmailAlerts({ email, demo, kinds }: {
  email: string | null; demo: boolean; kinds: AssignmentKind[];
}) {
  const [message, setMessage] = useState("");
  const [pending, run] = useTransition();
  return <section id="email-alerts" aria-label="Email alerts" className="rounded-2xl border border-teal-200 bg-teal-50/70 p-4 text-teal-950 sm:p-5">
    <h2 className="flex items-center gap-2 font-bold">
      <svg width="19" height="19" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8" fill="none" aria-hidden="true">
        <rect x="2" y="4" width="20" height="16" rx="3"/><path d="m3 6 9 7 9-7"/>
      </svg>
      Email alerts
    </h2>
    <p className="mt-1 text-sm leading-5 [overflow-wrap:anywhere]">{demo ? "Email alerts are disabled for demo accounts." :
      email ? "Get new openings that match your role and specialty at " + email + "." :
      "Ask Stat Workforce to switch your badge login to email to receive alerts."}</p>
    <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
      {(["TRAVEL","REGISTRY"] as const).map(kind => {
        const enabled = kinds.includes(kind);
        const label = kind === "TRAVEL" ? "Travel jobs" : "Registry shifts";
        return <button key={kind} type="button" role="switch" aria-checked={enabled} aria-label={label}
          disabled={!email || pending} onClick={() => run(async () => {
            setMessage("");
            try {
              const ok = await setJobAlert(kind, !enabled);
              const name = kind === "TRAVEL" ? "Travel job" : "Registry shift";
              setMessage(ok ? name + (enabled ? " alerts are off." : " alerts are on.") : "Unable to save. Refresh and try again.");
            } catch { setMessage("Unable to save. Refresh and try again."); }
          })}
          className="flex min-h-12 items-center justify-between gap-2 rounded-xl border border-teal-200 bg-white px-3 py-2 text-sm font-semibold hover:border-teal-600 disabled:opacity-60">
          {label}
          <span aria-hidden="true" className="flex items-center gap-2 text-xs">
            {enabled ? "On" : "Off"}
            <span className={"flex h-6 w-11 items-center rounded-full p-1 " + (enabled ? "justify-end bg-teal-700" : "bg-slate-400")}>
              <span className="size-4 rounded-full bg-white shadow-sm"/>
            </span>
          </span>
        </button>;
      })}
    </div>
    {(message || pending) && <p className="mt-2 text-sm" role="status">{pending ? "Saving…" : message}</p>}
  </section>;
}
