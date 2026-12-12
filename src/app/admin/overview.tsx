import Link from "next/link";
import { DashboardShell } from "@/components/dashboard-shell";
import { clientSummary, fit, roster, shift } from "@/lib/agency";
import { requireAgencyAdmin } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { manageRequest } from "../agency-actions";
import { button, card, heading, Intro, line, pill, type Query, ShiftInfo, small, subtle } from "../portal-ui";
import { AdminNav } from "./admin-nav";
import { Employee, work } from "./employee";

export async function Overview({ query }: { query: Query }) {
  const user = await requireAgencyAdmin();
  const demo = query.mode === "demo", now = new Date();
  const [requests, nurses, applicants] = await Promise.all([
    prisma.agencyRequest.findMany({
      where: { closedAt: null, startsAt: { gt: now }, client: { isDemo: demo, archivedAt: null, status: { not: "INACTIVE" } }, ...(query.client ? { clientId: query.client } : {}) },
      include: { client: clientSummary, responses: true }, orderBy: { startsAt: "asc" },
    }), roster(demo), demo?0:prisma.staffEnrollment.count({where:{preference:{not:null},expiresAt:null}}),
  ]);
  const available = nurses.filter(n => n.availability.length);
  const needs = nurses.filter(n => work(n,now).length > 0).length;
  const suffix = demo ? "?mode=demo" : "";
  const pending = requests.filter(r => !r.reviewedAt).length;
  const open = requests.reduce((sum,r) => sum + r.quantity - r.responses.filter(a => a.matchedAt).length, 0);
  const responses = (r:typeof requests[number])=>r.responses.filter(a=>a.interestedAt && !a.matchedAt).length;
  const metrics = [
    {id:"new",count:pending,label:"New requests"},
    {id:"open",count:open,label:"Open positions"},
    {id:"responses",count:requests.reduce((n,r)=>n+responses(r),0),label:"Staff responses"},
    {id:"available",count:available.length,label:"Staff available"},
  ];
  const tab=metrics.some(m=>m.id===query.tab && m.id!=="available") ? query.tab : undefined;
  const visible=requests.filter(r=>tab==="new" ? !r.reviewedAt : tab==="open" ? r.quantity>r.responses.filter(a=>a.matchedAt).length : tab==="responses" ? responses(r)>0 : true);
  const board=(filter?:string)=>{
    const params=new URLSearchParams();
    if(demo) params.set("mode","demo");
    if(query.client) params.set("client",query.client);
    if(filter) params.set("tab",filter);
    return "/admin"+(params.size?"?"+params:"");
  };
  return <DashboardShell roleLabel="Agency" userName={user.firstName} nav={<AdminNav current="/admin" hasAgencyAccess demo={demo} />}>
    <Intro title="Hospital requests" subtitle="Review shift needs, compare availability and match staff. All times Pacific." path="/admin" notice={query.notice} demo={demo} />
    {applicants>0 && <Link className="mb-4 block rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm font-semibold text-teal-900" href="/admin/staff#applications">Review {applicants} staff {applicants===1?"application":"applications"} →</Link>}
    <nav aria-label="Request filters" className="mb-5 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-slate-200 bg-slate-200 shadow-sm sm:grid-cols-4">
      {metrics.map(({id,count,label})=>
        <Link key={id} href={id==="available"?"#available":board(id===tab?undefined:id)} aria-current={tab===id?"true":undefined}
          className="group flex flex-col gap-1 border-b-[3px] border-transparent bg-white px-4 py-3 hover:border-teal-700 aria-[current=true]:border-[#8b1020] aria-[current=true]:bg-rose-50 sm:px-6">
          <span className="text-xs font-semibold text-slate-600 sm:text-sm">{label}</span>
          <span className={line+" text-2xl font-bold tabular-nums sm:text-3xl "+(count && id==="new"?"text-[#8b1020]":id==="available"?"text-teal-800":"")}>{count}
            <span aria-hidden className="text-base font-medium text-slate-400 group-hover:text-teal-800">{id==="available"?"↓":"→"}</span></span>
        </Link>)}
    </nav>
    {tab && <div className={line+" mb-4"}><span className={pill}>{metrics.find(m=>m.id===tab)?.label} · {visible.length}</span>
      <Link className={subtle} href={board()}>All requests</Link></div>}
    {query.client && <Link className={subtle + " mb-4 inline-block"} href={"/admin"+suffix}>Show all facilities</Link>}
    <div className="grid items-start gap-6 lg:grid-cols-[1.8fr_1fr]">
      <section className="min-w-0 space-y-4">
        {!requests.length && <div className={card + " space-y-3"}>
          <h2 className={heading}>No upcoming requests</h2>
          <p className={small}>Requests appear here when a hospital submits a shift or contract. This board checks for updates every 20 seconds.</p>
          <div className={line}><Link className={button} href="/admin/hospitals">Open Hospital CRM</Link><Link className={subtle} href="/admin/demo">Try the demo logins</Link></div>
        </div>}
        {tab && !visible.length && !!requests.length && <p className={card}>No requests match this filter.</p>}
        {visible.map(r => {
          const matches = r.responses.filter(a => a.matchedAt).length;
          const fields = <><input type="hidden" name="id" value={r.id} /><input type="hidden" name="mode" value={demo ? "demo" : "live"} /></>;
          const candidates = nurses.map(n => {
            const answer = r.responses.find(a => a.workerId === n.id);
            return { n, answer, fits: fit(n,r,!!answer?.interestedAt) };
          }).filter(c => c.answer || c.fits).sort((a,b) => Number(!!b.answer) - Number(!!a.answer));
          return <article key={r.id} className={card + " space-y-4"}>
            <div className={line}>
              <span className={pill}>{r.weeks ? "Travel" : "Registry"} · {matches} of {r.quantity} matched</span>
              {!r.reviewedAt && <form action={manageRequest}>{fields}<button className={subtle} name="action" value="review">New · Mark reviewed</button></form>}
            </div>
            <div><h2 className={heading}>{r.client.facilityName}</h2><ShiftInfo item={r} /></div>
            {r.notes && <p className={small + " break-words"}>{r.notes}</p>}
            <div className="space-y-3 border-t border-slate-200 pt-4">
              <h3 className="text-sm font-bold text-slate-600">{r.weeks ? "Travel inquiries" : "Volunteers & available staff"}</h3>
              {!candidates.length && <p className={small}>{r.weeks ? "Waiting for a nurse to submit interest." : "No responses or availability covering this shift yet."}</p>}
              {candidates.map(({ n, answer, fits }) => <div className={line} key={n.id}>
                <div><Employee n={n} demo={demo} /><p className={small}>{answer?.matchedAt ? "Matched" : answer?.interestedAt ? r.weeks ? "Interested" : "Volunteered" : "Available"}{!fits && !answer?.matchedAt && " · Check specialty or conflict"}</p>
                  {work(n,now).length > 0 && <p className="text-xs font-semibold text-amber-800">Review credentials & tasks</p>}
                </div>
                {(answer?.matchedAt || (fits && matches < r.quantity)) && <form action={manageRequest}>{fields}<input type="hidden" name="worker" value={n.id} />
                  <button className={answer?.matchedAt ? subtle : button} name="action" value={answer?.matchedAt ? "release" : "match"}>{answer?.matchedAt ? "Remove match" : "Match"}</button>
                </form>}
              </div>)}
            </div>
          </article>;
        })}
        <p className={small}>Matching is preliminary. Verify documents, full schedules, facility requirements and acceptance before confirming coverage.</p>
      </section>
      <aside id="available" className={card + " scroll-mt-4 space-y-4"}>
        <h2 className={heading}>Nurse availability</h2>
        {!available.length && <p className={small}>When staff post hours, you’ll see them here.</p>}
        {available.map(n => <div key={n.id} className="border-b border-slate-100 pb-3"><Employee n={n} demo={demo} />
          <p className={small}>{n.specialties.join(" / ")}</p>
          {n.availability.slice(0,2).map(a => <p key={a.id} className="mt-2 text-sm tabular-nums">{shift(a)}</p>)}
          {n.availability.length>2 && <details className="mt-2"><summary className={subtle}>Show {n.availability.length-2} more</summary>
            <div className="max-h-60 overflow-y-auto">{n.availability.slice(2).map(a=><p className="mt-2 text-sm tabular-nums" key={a.id}>{shift(a)}</p>)}</div>
          </details>}
        </div>)}
        {needs > 0 && <Link href={"/admin/staff?tab=due"+(demo?"&mode=demo":"")} className="block rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-950">{needs} staff {needs===1?"member needs":"members need"} follow-up →</Link>}
        <Link href={"/admin/staff"+suffix} className={subtle}>View agency staff</Link>
      </aside>
    </div>
  </DashboardShell>;
}
