"use client";

import { useId, useState, type ReactNode } from "react";

export function RequestGroup({ past, count, children }: {
  past: boolean;
  count: number;
  children: ReactNode;
}) {
  const [expanded, setExpanded] = useState(!past);
  const id = useId();
  const title = past ? "Past requests" : "Current requests";
  return <section>
    <h3>
      <button type="button" aria-expanded={expanded} aria-controls={id}
        onClick={() => setExpanded(open => !open)}
        className={"flex min-h-12 w-full cursor-pointer flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 " +
          (past ? "bg-slate-100 text-slate-800 hover:bg-slate-200" : "bg-teal-50 text-teal-950 hover:bg-teal-100")}>
        <span>{title} <span className="ml-1 rounded-full bg-white px-2 py-0.5 text-xs tabular-nums">{count}</span></span>
        <span className="flex items-center gap-1 text-xs font-semibold">
          <span aria-hidden="true" className="text-lg leading-none">{expanded ? "−" : "+"}</span>
          {expanded ? "Minimize" : "Expand"}
        </span>
      </button>
    </h3>
    <div id={id} hidden={!expanded} className="mt-3 space-y-3">
      {count ? children : <p className="px-3 text-sm text-slate-600">No {title.toLowerCase()}.</p>}
    </div>
  </section>;
}
