import Link from "next/link";
import { clearanceSummary } from "@/lib/credential-tracker";
import { fit, roster, shift } from "@/lib/agency";
import { requireAgencyAdmin } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { manageRequest } from "../agency-actions";
import { button, card, heading, Intro, line, pill, type Query, ShiftInfo, small, subtle } from "../portal-ui";
import { AgencyShell } from "./agency-shell";
import { Employee, work } from "./employee";

export async function Overview({ query }: { query: Query }) {
  const user = await requireAgencyAdmin();
  const demo = query.mode === "demo", now = new Date();
  const [requests, nurses, applicants] = await Promise.all([
    prisma.agencyRequest.findMany({
      where: { closedAt: null, startsAt: { gt: now }, client: { isDemo: demo, archivedAt: null, status: { not: "INACTIVE" } }, ...(query.client ? { clientId: query.client } : {}) },
      include: { client: {select:{facilityName:true,isDemo:true,city:true,clearanceKeys:true}}, responses: {include:{notices:true}} }, orderBy: { startsAt: "asc" },
    }), roster(demo), demo?0:prisma.staffEnrollment.count({where:{preference:{not:null},expiresAt:null,declinedAt:null}}),
  ]);
  const available = nurses.filter(n => n.availability.length);
  const needs = nurses.filter(n => work(n,now).length > 0).length;
  const suffix = demo ? "?mode=demo" : "";
  const pending = requests.filter(r => !r.reviewedAt).length;
  const open = requests.reduce((sum,r) => sum + r.quantity - r.responses.filter(a => a.matchedAt).length, 0);
  const matched = (r:typeof requests[number])=>r.responses.filter(a=>a.matchedAt).length;
  const metrics = [
    {id:"new",count:pending,label:"New requests"},
    {id:"open",count:open,label:"Open positions"},
    {id:"matched",count:requests.reduce((n,r)=>n+matched(r),0),label:"Matched staff"},
    {id:"available",count:available.length,label:"Staff available"},
  ];
  const tab=metrics.some(m=>m.id===query.tab && m.id!=="available") ? query.tab : undefined;
  const visible=requests.filter(r=>tab==="new" ? !r.reviewedAt : tab==="open" ? r.quantity>r.responses.filter(a=>a.matchedAt).length : tab==="matched" ? matched(r)>0 : true);
  const board=(filter?:string)=>{
    const params=new URLSearchParams();
    if(demo) params.set("mode","demo");
    if(query.client) params.set("client",query.client);
    if(filter) params.set("tab",filter);
    return "/admin"+(params.size?"?"+params:"");
  };
  return <AgencyShell name={user.firstName} current="/admin" demo={demo}>
    <Intro title="Hospital requests" subtitle="Upcoming shifts and contracts · Pacific time" path="/admin" notice={query.notice} demo={demo} />
    {applicants>0 && <Link className="mb-4 block rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm font-semibold text-teal-900" href="/admin/staff?tab=applications#applications">Review {applicants} staff {applicants===1?"application":"applications"} →</Link>}
    <nav aria-label="Request filters" className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
      {metrics.map(({id,count,label})=>
        <Link key={id} href={id==="available"?"#available":board(id===tab?undefined:id)} aria-current={tab===id?"true":undefined}
          className="group flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-3 hover:border-teal-700 aria-[current=true]:border-[#8b1020] aria-[current=true]:bg-rose-50 xl:px-5">
          <span className="text-xs font-semibold text-slate-600 sm:text-sm">{label}</span>
          <span className={line+" text-xl font-semibold tabular-nums sm:text-2xl "+(count && id==="new"?"text-[#8b1020]":id==="available"?"text-teal-800":"")}>{count}
            </span>
        </Link>)}
    </nav>
    {tab && <div className={line+" mb-4"}><span className={pill}>{metrics.find(m=>m.id===tab)?.label} · {visible.length}</span>
      <Link className={subtle} href={board()}>All requests</Link></div>}
    {query.client && <Link className={subtle + " mb-4 inline-block"} href={"/admin"+suffix}>Show all facilities</Link>}
    <div className="grid items-start gap-4 md:grid-cols-[1.7fr_1fr]">
      <section className="min-w-0 space-y-4">
        {!requests.length && <div className={card + " space-y-3"}>
          <h2 className={heading}>No upcoming requests</h2>
          <p className={small}>New hospital requests appear here automatically.</p>
          <div className={line}><Link className={button} href="/admin/hospitals">Open Hospital CRM</Link><Link className={subtle} href="/admin/demo">Demo logins</Link></div>
        </div>}
        {tab && !visible.length && !!requests.length && <p className={card}>No requests match this filter.</p>}
        {visible.map(r => {
          const matches = r.responses.filter(a => a.matchedAt).length;
          const fields = <><input type="hidden" name="id" value={r.id} /><input type="hidden" name="mode" value={demo ? "demo" : "live"} /></>;
          const candidates = nurses.map(n => {
            const answer = r.responses.find(a => a.workerId === n.id);
            return { n, answer, fits: fit(n,r,true), available:fit(n,r,r.agencyListing && !!answer?.interestedAt) };
          }).filter(c => c.answer?.matchedAt || c.answer?.declinedAt || c.fits).sort((a,b) => Number(!!b.answer?.matchedAt) - Number(!!a.answer?.matchedAt) || Number(b.available)-Number(a.available));
          return <article key={r.id} className={card + " space-y-3 " + (!r.reviewedAt ? "border-l-4 border-l-[#8b1020]" : "")}>
            <div className={line}>
              <span className={pill}>{r.weeks ? "Travel" : "Registry"} · {r.responses.filter(a=>a.acceptedAt).length} accepted · {matches-r.responses.filter(a=>a.acceptedAt).length} pending · {r.quantity-matches} open</span>
              {!r.reviewedAt && <form action={manageRequest}>{fields}<button className={subtle} name="action" value="review">New · Mark reviewed</button></form>}
            </div>
            <div><h2 className={heading}>{r.client.facilityName}</h2><ShiftInfo item={r} /></div>
            {r.notes && <details><summary className="text-sm font-semibold text-teal-800">Shift notes</summary><p className={small + " whitespace-pre-wrap"}>{r.notes}</p></details>}
            <div className="space-y-2 border-t border-slate-200 pt-3">
              <h3 className="text-sm font-bold text-slate-600">{r.agencyListing ? "Agency listing" : "Private request"} · Match staff</h3>
              {!candidates.length && <p className={small}>No staff match this specialty and role without a scheduling conflict.</p>}
              {candidates.map(({ n, answer, fits, available }) => <div className={line} key={n.id}>
                <div><Employee n={n} demo={demo} /><p className={small}>{answer?.acceptedAt ? "Offer accepted" : answer?.declinedAt ? "Offer declined" : answer?.matchedAt ? "Awaiting nurse response" : available ? "Available" : r.weeks ? "Confirm contract schedule" : "No covering hours posted"}{!fits && !answer?.matchedAt && " · Check specialty or conflict"}</p>
                  {answer?.matchedAt && answer.notices.map(mail=><p key={mail.id} className={"text-xs font-semibold "+(mail.sentAt?"text-teal-800":mail.nextAttemptAt?"text-amber-800":"text-red-800")}>
                    {mail.kind==="offer"?"Nurse":mail.kind==="admin"?"Admin":"Hospital"} email · {mail.sentAt?"Sent":mail.nextAttemptAt?"Queued":"Failed · check address"}
                  </p>)}
                  {answer?.matchedAt && answer.notices.some(m=>!m.sentAt&&!m.nextAttemptAt) && <form action={manageRequest}>{fields}
                    <input type="hidden" name="worker" value={n.id}/><button name="action" value="retry" className={subtle}>Retry failed email</button>
                  </form>}
                  <Link className="text-xs font-semibold text-teal-900 underline" href={"/admin/staff/"+n.id+suffix}>{clearanceSummary(n,r,now)}</Link>
                  {n.agencyTasks.length>0&&<p className={small}>Open tasks · {n.agencyTasks.length}</p>}
                </div>
                {(answer?.matchedAt || (fits && matches < r.quantity)) && <form className="flex flex-wrap items-center gap-3" action={manageRequest}>{fields}<input type="hidden" name="worker" value={n.id} />
                  <input type="hidden" name="offer" value={answer?.matchedAt?.toISOString()??""}/>
                  <input type="hidden" name="accepted" value={answer?.acceptedAt?.toISOString()??""}/>
                  {answer?.acceptedAt && <label className="flex items-center gap-2 text-sm"><input type="checkbox" required/>I’ve coordinated this cancellation</label>}
                  {!answer?.matchedAt && !available && <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="confirmed" value="yes" required/>Availability confirmed with nurse</label>}
                  <button className={answer?.matchedAt ? subtle : button} name="action" value={answer?.matchedAt ? "release" : "match"}>{answer?.matchedAt ? "Remove match" : answer?.declinedAt ? "Offer again" : "Match"}</button>
                </form>}
              </div>)}
            </div>
          </article>;
        })}
        {!!visible.length && <p className="text-xs leading-5 text-slate-600">Matching sends a private offer to the nurse. Acceptance emails you and the hospital. Confirm clearance and reporting instructions separately.</p>}
      </section>
      <aside id="available" className={card + " scroll-mt-4 space-y-4"}>
        <h2 className={heading}>Nurse availability</h2>
        {!available.length && <p className={small}>No hours posted yet.</p>}
        {available.map(n => <div key={n.id} className="border-b border-slate-100 pb-3"><Employee n={n} demo={demo} />
          <p className={small}>{n.specialties.join(" / ")}</p>
          {n.availability.slice(0,1).map(a => <p key={a.id} className="mt-2 text-sm tabular-nums">{shift(a)}</p>)}
          {n.availability.length>1 && <details className="mt-2"><summary className={subtle}>Show {n.availability.length-1} more</summary>
            <div className="max-h-60 overflow-y-auto">{n.availability.slice(1).map(a=><p className="mt-2 text-sm tabular-nums" key={a.id}>{shift(a)}</p>)}</div>
          </details>}
        </div>)}
        {needs > 0 && <Link href={"/admin/staff?tab=due"+(demo?"&mode=demo":"")} className="block rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-950">{needs} staff {needs===1?"member needs":"members need"} follow-up →</Link>}
        <Link href={"/admin/staff"+suffix} className={subtle}>View agency staff →</Link>
      </aside>
    </div>
  </AgencyShell>;
}
