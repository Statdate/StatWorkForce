import Link from "next/link";
import { requireAgencyAdmin } from "@/lib/dal";
import { sheetRows } from "@/lib/data/agency-clock";
import { duration, stamp } from "@/lib/time-sheet";
import { addDays } from "@/lib/shift-time";
import { AgencyShell } from "../agency-shell";
import { StaffingRefresh } from "@/app/staffing-refresh";
import { History, labels } from "../../worker/timecards/history";

export default async function Timecards({searchParams}:{searchParams:Promise<{week?:string}>}){
  const owner=await requireAgencyAdmin();
  const rows=await sheetRows();
  const weeks=[...new Set(rows.map(r=>r.week))].sort().reverse();
  const {week}=await searchParams;
  const selected=week&&weeks.includes(week)?week:"";
  const visible=rows.filter(r=>!selected||selected===r.week);
  const workers=Map.groupBy(visible,r=>r.card.workerId);
  const pending=visible.filter(r=>r.corrections.some(c=>c.approved===null));
  const total=(items:typeof rows)=>duration(items.reduce((sum,r)=>sum+(r.ms??0),0));
  return <AgencyShell name={owner.firstName} current="/admin/timecards">
    <StaffingRefresh/>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h1 className="text-2xl font-bold">Timecards</h1>
      <strong className="rounded-lg bg-teal-50 px-4 py-2 text-teal-950">Total hours · {total(visible)}</strong>
    </div>
    <p className="my-2 text-xs text-slate-600">Pacific time · HH:MM:SS · Completed shifts less recorded lunches. Pending corrections are excluded.</p>
    {pending.length>0&&<section className="my-4 rounded-xl border border-amber-300 bg-amber-50 p-3">
      <h2 className="font-bold">Late punches awaiting review ({pending.length})</h2>
      {pending.map(({card:c,events,corrections})=><details key={c.workerId+c.requestId} className="mt-2 text-sm">
        <summary className="cursor-pointer font-semibold">{c.name} · {c.facility} · {c.unit} · {c.when}</summary>
        {events.map((p,i)=><p key={i}>{labels[p.kind]} · {stamp(p.recordedAt)}{p.late?" · Approved correction":""}{p.originalTime&&" · Original "+stamp(p.originalTime)}</p>)}
        <History admin items={corrections.filter(x=>x.approved===null)}/>
      </details>)}
    </section>}
    <nav className="my-3 flex gap-2 overflow-auto pb-1" aria-label="Week">
      {["",...weeks].map(w=><Link key={w} href={w?"/admin/timecards?week="+w:"/admin/timecards"} aria-current={selected===w?"page":undefined}
        className="shrink-0 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold aria-[current=page]:bg-slate-900 aria-[current=page]:text-white">
        {w?w+" – "+addDays(w,6):"All weeks"}
      </Link>)}
    </nav>
    {!visible.length&&<p>No shifts to display.</p>}
    {[...workers].map(([id,items])=><section key={id} className="mb-3 overflow-hidden rounded-xl border border-slate-200 bg-white text-sm">
      <h2 className="flex flex-wrap justify-between gap-2 bg-slate-100 px-3 py-2 font-bold"><span>{items[0].card.name}</span><span className="tabular-nums">{total(items)}</span></h2>
      {items.map(({card:c,ms,events,corrections})=><details key={c.requestId} className="border-t border-slate-100 px-3 py-2">
        <summary className="cursor-pointer">
          <span className="float-right ml-2 font-semibold tabular-nums">{ms===null?c.state:duration(ms)}</span>
          {c.facility} · {c.unit} <span className="text-xs text-slate-600">{c.when}</span>
        </summary>
        <div className="mt-2 space-y-1">
          {events.map((p,i)=><p key={i}>{labels[p.kind]} · {stamp(p.recordedAt)}{p.late?" · Approved correction":""}{p.originalTime&&" · Original "+stamp(p.originalTime)}</p>)}
          <History items={corrections}/>
        </div>
      </details>)}
    </section>)}
  </AgencyShell>;
}
