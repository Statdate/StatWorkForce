import { requireAgencyAdmin } from "@/lib/dal";
import { timecards } from "@/lib/data/agency-clock";
import { AgencyShell } from "../agency-shell";
import { StaffingRefresh } from "@/app/staffing-refresh";

export default async function Timecards(){
  const owner=await requireAgencyAdmin();
  const cards=await timecards();
  return <AgencyShell name={owner.firstName} current="/admin/timecards">
    <StaffingRefresh/>
    <h1 className="text-2xl font-bold">Timecards</h1>
    <p className="mb-4">Original server timestamps in Pacific time. Entries are read-only.</p>
    {!cards.length&&<p>No shifts to display.</p>}
    {cards.map(c=><article key={c.workerId+c.requestId} className="mb-4 rounded-xl border border-slate-200 bg-white p-4">
      <h2 className="font-bold">{c.name} · {c.state}</h2><p>{c.facility} · {c.unit}</p><p>{c.when}</p>
      {c.punches.map((p,i)=><div key={i} className="flex flex-wrap justify-between gap-2 border-t border-slate-100 py-2"><strong>{p.label}</strong>{p.time}</div>)}
    </article>)}
  </AgencyShell>;
}
