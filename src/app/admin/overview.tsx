import {MailStatus} from "./mail-status";
import {expireOffers} from "@/lib/data/expire-offers";
import { requestVersion } from "@/lib/data/manage-request";
import Link from "next/link";
import { clearanceSummary } from "@/lib/credential-tracker";
import { shiftHours } from "@/lib/shift-time";
import { fit, roster, shift } from "@/lib/agency";
import { requireAgencyAdmin } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { manageRequest } from "../agency-actions";
import { button, card, heading, Intro, line, pill, type Query, small, subtle } from "../portal-ui";
import { AgencyShell } from "./agency-shell";
import { NursePicker } from "./nurse-picker";
import { Employee, work } from "./employee";

export async function Overview({ query }: { query: Query }) {
  const user = await requireAgencyAdmin();
  const demo = false, now = new Date();
  await expireOffers(now);
  const [rows, nurses, applicants] = await Promise.all([
    prisma.agencyRequest.findMany({
      where: { closedAt: null, endsAt: { gt: now }, client: { isDemo: demo, archivedAt: null, status: { not: "INACTIVE" } }, ...(query.client ? { clientId: query.client } : {}) },
      include: { client: {select:{facilityName:true,isDemo:true,city:true,clearanceKeys:true}}, responses: {include:{notices:true,corrections:{where:{approved:true,clockOut:{not:null}},select:{id:true}},punches:{where:{kind:"OUT"},select:{id:true}},worker:{select:{firstName:true,lastName:true}}}} }, orderBy: { startsAt: "asc" },
    }), roster(demo), demo?0:prisma.staffEnrollment.count({where:{preference:{not:null},expiresAt:null,declinedAt:null}}),
  ]);
  const requests=rows.filter(r=>r.startsAt>now);
  const started=rows.filter(r=>r.startsAt<=now);
  const available = nurses.filter(n => n.availability.length);
  const needs = nurses.filter(n => work(n,now).length > 0).length;
  const suffix = "";
  const pending = requests.filter(r => !r.reviewedAt).length;
  const open = requests.reduce((sum,r) => sum + r.quantity - r.responses.filter(a => a.matchedAt).length, 0);
  const matched = (r:typeof requests[number])=>r.responses.filter(a=>a.matchedAt).length;
  const lateVolunteer=(r:typeof rows[number])=>!r.weeks&&!r.agencyListing&&matched(r)<r.quantity&&
    r.responses.some(a=>a.interestedAt&&!a.matchedAt&&!a.declinedAt);
  const metrics = [
    {id:"",count:requests.length,label:"All"},
    {id:"new",count:pending,label:"New"},
    {id:"open",count:open,label:"Open"},
    {id:"matched",count:requests.reduce((n,r)=>n+matched(r),0),label:"Matched"},
    {id:"available",count:available.length,label:"Staff available"},
  ];
  const tab=metrics.find(m=>m.id===query.tab)?.id ?? "";
  const active=started.filter(r=>!tab||lateVolunteer(r)).sort((a,b)=>Number(b.id===query.edit)-Number(a.id===query.edit)||Number(lateVolunteer(b))-Number(lateVolunteer(a)));
  const visible=requests.filter(r=>tab==="new" ? !r.reviewedAt : tab==="open" ? r.quantity>matched(r) : tab==="matched" ? matched(r)>0 : true);
  const board=(filter?:string,requestId?:string)=>{
    const params=new URLSearchParams();
    if(query.client) params.set("client",query.client);
    if(filter) params.set("tab",filter);
    if(requestId) params.set("edit",requestId);
    return "/admin"+(params.size?"?"+params:"");
  };
  const date=new Intl.DateTimeFormat("en-US",{timeZone:"America/Los_Angeles",weekday:"short",month:"short",day:"numeric",year:"numeric"});
  return <AgencyShell name={user.firstName} current="/admin">
    <Intro title="Hospital requests" subtitle="Upcoming shifts and contracts · Pacific time" notice={query.notice} />
    <MailStatus/>
    <nav aria-label="Request filters" className="mb-4 flex flex-wrap items-center gap-1">
      {metrics.map(({id,count,label})=>
        <Link key={id} href={board(id)} scroll={false} aria-current={tab===id?"page":undefined}
          className={"inline-flex min-h-10 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-slate-600 hover:bg-slate-200 aria-[current=page]:bg-[#12293e] aria-[current=page]:text-white sm:px-3 sm:text-sm "+(id==="available"?"sm:ml-auto":"")}>
          {label}<span className={"rounded-md px-1.5 py-0.5 text-xs tabular-nums "+(tab===id?"bg-white/15":id==="new"&&count?"bg-rose-100 text-rose-900":"bg-slate-200/80")}>{count}</span>
        </Link>)}
    </nav>
    {active.length>0 && <section className={card+" mb-4 space-y-2"}>
      <h2 className="font-bold">Started shifts</h2>
      {active.map(r=><article key={r.id} id={"request-"+r.id} className={"scroll-mt-4 border-t border-slate-100 pt-2 text-sm "+(lateVolunteer(r)?"rounded-lg bg-amber-50 p-3":"")}>
        <p className="font-semibold">{r.client.facilityName} · {r.unit} · {r.specialty} {r.nurseType}</p>
        <p className={small}>{shift(r)}</p>
        {!r.weeks&&!r.agencyListing&&matched(r)<r.quantity&&<p className="font-semibold text-teal-800">{r.quantity-matched(r)} open · Remaining hours only</p>}
        {r.responses.filter(a=>!a.declinedAt&&(a.matchedAt||a.interestedAt)).map(a=>
          <div className={line} key={a.workerId}><p>{a.worker.firstName} {a.worker.lastName} · {a.punches.length||a.corrections.length?"Clocked out":a.acceptedAt?"Confirmed":a.matchedAt?"Offer pending":r.weeks?"Interested":"Volunteered"}</p>
            {!r.weeks&&!r.agencyListing&&!a.matchedAt&&a.interestedAt&&matched(r)<r.quantity&&
              <form action={manageRequest}>
                <input type="hidden" name="id" value={r.id}/>
                <input type="hidden" name="version" value={requestVersion(r)}/>
                <input type="hidden" name="worker" value={a.workerId}/>
                <button className={button} name="action" value="confirm">Confirm remaining hours</button>
              </form>}
          </div>)}
      </article>)}
      <Link className={subtle} href="/admin/timecards">View timecards</Link>
    </section>}
    {query.client && <Link className={subtle + " mb-4 inline-block"} href={"/admin"+suffix}>Show all facilities</Link>}
    {tab!=="available" ? <section aria-label="Upcoming requests" className="min-w-0 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white shadow-sm">
        {!requests.length && <div className={card + " space-y-3"}>
          <h2 className={heading}>No upcoming requests</h2>
          <p className={small}>New hospital requests appear here automatically.</p>
          <div className={line}><Link className={button} href="/admin/hospitals">Open Hospital CRM</Link></div>
        </div>}
        {tab && !visible.length && !!requests.length && <p className={card}>No requests match this filter.</p>}
        {visible.map(r => {
          const matches = matched(r);
          const accepted=r.responses.filter(a=>a.acceptedAt).length;
          const waiting=matches-accepted, remaining=r.quantity-matches;
          const interested=r.responses.filter(a=>a.interestedAt&&!a.matchedAt&&!a.declinedAt);
          const volunteers=interested.length;
          const expanded=query.edit===r.id;
          const failed=r.responses.some(a=>a.matchedAt && a.notices.some(m=>!m.sentAt&&!m.nextAttemptAt));
          const declined=remaining>0 && r.responses.some(a=>a.declinedAt);
          const status=failed?"Email failed":declined?"Declined · "+remaining+" open":remaining?remaining+" open":waiting?waiting+" pending":"Accepted";
          const tone=failed||declined?"bg-rose-100 text-rose-900":remaining?"bg-sky-50 text-sky-900":waiting?"bg-amber-50 text-amber-900":"bg-emerald-50 text-emerald-900";
          const fields = <><input type="hidden" name="version" value={requestVersion(r)}/><input type="hidden" name="client" value={query.client??""}/><input type="hidden" name="id" value={r.id} /><input type="hidden" name="mode" value={demo ? "demo" : "live"} /></>;
          const candidates = !expanded ? [] : nurses.map(n => {
            const answer = r.responses.find(a => a.workerId === n.id);
            return { n, answer, fits: fit(n,r,true), available:fit(n,r,!r.weeks&&!!answer?.interestedAt) };
          }).filter(c => c.answer?.matchedAt || c.answer?.declinedAt || c.fits).sort((a,b) => Number(!!b.answer?.matchedAt) - Number(!!a.answer?.matchedAt) || Number(b.available)-Number(a.available));
          const nurseDetails = ({ n, answer, fits, available }:typeof candidates[number]) => <div className={line} key={n.id}>
                <div><Employee n={n} demo={demo} /><p className={small}>{answer?.acceptedAt ? (answer.interestedAt&&!r.weeks?"Volunteer confirmed":"Offer accepted") : answer?.declinedAt ? "Offer declined" : answer?.matchedAt ? "Awaiting nurse response" : answer?.interestedAt ? (r.weeks?"Interested":"Volunteered") : available ? "Available" : r.weeks ? "Confirm contract schedule" : "No covering hours posted"}{!fits && !answer?.matchedAt && " · Check specialty or conflict"}</p>
                  {answer?.matchedAt && answer.notices.map(mail=><p key={mail.id} className={"text-xs font-semibold "+(mail.sentAt?"text-teal-800":mail.nextAttemptAt?"text-amber-800":"text-red-800")}>
                    {(mail.kind==="offer"||mail.kind==="confirmation")?"Nurse":mail.kind==="admin"?"Admin":"Hospital"} email · {mail.sentAt?"Sent":mail.nextAttemptAt?"Queued":"Failed · check address"}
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
                  {answer?.acceptedAt && <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="coordinated" value="yes" required/>I’ve coordinated this cancellation</label>}
                  {!answer?.matchedAt && !available && <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="confirmed" value="yes" required/>Availability confirmed with nurse</label>}
                  <button className={answer?.matchedAt ? subtle : button} name="action" value={answer?.matchedAt ? "release" : answer?.interestedAt&&!r.weeks&&!r.agencyListing ? "confirm" : "match"}>{answer?.matchedAt ? "Remove match" : answer?.declinedAt ? "Offer again" : answer?.interestedAt&&!r.weeks&&!r.agencyListing ? "Confirm volunteer" : "Match & send offer"}</button>
                </form>}
              </div>;
          return <article key={r.id} id={"request-"+r.id} className="scroll-mt-4">
            <Link href={board(tab,expanded?undefined:r.id)} prefetch={false} scroll={false} aria-expanded={expanded}
              className={"grid grid-cols-[minmax(0,1fr)_auto_16px] items-center gap-x-2 gap-y-1 rounded-xl px-4 py-3 hover:bg-slate-50 focus-visible:outline-teal-700 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto_16px] sm:gap-x-5 sm:px-5 sm:py-4 "+(expanded?"bg-slate-50":"")}>
              <span className="min-w-0">
                <span className="flex flex-wrap items-center gap-x-2 font-bold tracking-tight">{r.client.facilityName}
                  {volunteers>0&&<span className="rounded-md bg-teal-50 px-2 py-1 text-xs text-teal-900">{volunteers} {r.weeks?"interested":"volunteered"}</span>}
                  {!r.reviewedAt && <span className="text-xs font-semibold text-rose-800">New</span>}
                </span>
                {volunteers>0 && (r.weeks||!remaining) && <span className="block break-words text-sm font-semibold text-teal-800">
                  {interested.map(a=>a.worker.firstName+" "+a.worker.lastName).join(", ")}
                </span>}
                <span className="block text-sm text-slate-600">{r.specialty} {r.nurseType}{r.unit.toLowerCase()!==r.specialty.toLowerCase()?" · "+r.unit:""}{r.weeks||r.contractId?" · Travel":""}</span>
              </span>
              <span className="col-span-3 row-start-2 flex flex-wrap gap-x-2 text-sm sm:col-span-1 sm:col-start-2 sm:row-start-1 sm:block">
                <span className="font-semibold">{date.format(r.startsAt)}</span>
                <span className="tabular-nums text-slate-600 sm:block">{shiftHours(r)}</span>
              </span>
              <span className={"justify-self-end rounded-full px-2.5 py-1 text-xs font-semibold "+tone}>{status}</span>
              <svg aria-hidden="true" className={"text-slate-500 "+(expanded?"rotate-180":"")} width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="m3 6 5 5 5-5"/></svg>
            </Link>
            {remaining>0&&!r.weeks&&volunteers>0&&<div className="mx-4 mb-3 divide-y divide-teal-100 rounded-xl bg-teal-50 px-3 sm:mx-5">
              {interested.map(a=>{
                const nurse=nurses.find(n=>n.id===a.workerId);
                const eligible=nurse&&fit(nurse,r,true);
                const name=a.worker.firstName+" "+a.worker.lastName;
                return <div key={a.workerId} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div className="min-w-0 flex-1 break-words">
                    <p className="text-sm font-semibold text-teal-950">{name}</p>
                    {nurse?<Link className="text-xs text-teal-900 underline" href={"/admin/staff/"+nurse.id}>{clearanceSummary(nurse,r,now)}</Link>:null}
                    {!eligible&&<p className={small}>Check active status, specialty or schedule conflict.</p>}
                  </div>
                  {eligible&&<form action={manageRequest}>{fields}
                    <input type="hidden" name="worker" value={a.workerId}/>
                    <button className={button} name="action" value="confirm" aria-label={"Approve "+name}>Approve</button>
                  </form>}
                </div>;
              })}
              <p className="pb-2 pt-1 text-xs text-teal-900">Approval confirms the shift and notifies the nurse and hospital. Complete clearance before confirmation.</p>
            </div>}
            {expanded && <div className="space-y-3 px-4 pb-5 pt-3 sm:px-5">
            <div className={line}>
              <span className={pill}>{r.contractId?"Private travel shift":r.weeks ? "Travel · "+r.weeks+" weeks · "+r.weeklyHours+" h/week" : "Registry"} · {accepted} accepted · {waiting} pending · {remaining} open</span>
              {!r.reviewedAt && <form action={manageRequest}>{fields}<button className={subtle} name="action" value="review">Mark reviewed</button></form>}
            </div>
            {r.notes && <details><summary className="text-sm font-semibold text-teal-800">Shift notes</summary><p className={small + " whitespace-pre-wrap"}>{r.notes}</p></details>}
            <div className="space-y-2 border-t border-slate-200 pt-3">
              {candidates.filter(c=>c.answer?.matchedAt).map(nurseDetails)}
              {(r.weeks||!remaining)&&interested.filter(a=>!candidates.some(c=>c.n.id===a.workerId&&c.fits)).map(a=>
                <p key={a.workerId} className={small}>{a.worker.firstName} {a.worker.lastName} · Review eligibility or scheduling conflict</p>)}
              {!r.contractId&&!r.agencyListing && remaining>0 && <p className="text-sm font-medium text-teal-900">
                {r.weeks?"Visible in Travel jobs. Confirm the schedule before sending an offer.":"Visible to matching staff. Confirm a volunteer or send a direct offer."}
              </p>}
              {!r.contractId&&remaining>0 && <NursePicker key={r.id} choices={candidates.filter(c=>c.fits && !c.answer?.matchedAt && (r.weeks || !c.answer?.interestedAt || c.answer.declinedAt)).map(c=>({
                id:c.n.id, name:c.n.firstName+" "+c.n.lastName+", "+c.n.nurseType,
                interested:!!c.answer?.interestedAt&&!!r.weeks, available:c.available, declined:!!c.answer?.declinedAt, details:nurseDetails(c),
              }))}/>}
            </div>
            <p className="text-xs leading-5 text-slate-600">Confirmed matches notify the hospital. Complete clearance before confirmation.</p>
            </div>}
          </article>;
        })}
      </section> :
      <aside id="available" className={card + " space-y-4"}>
        <h2 className={heading}>Nurse availability</h2>
        {!available.length && <p className={small}>No hours posted yet.</p>}
        {available.map(n => <div key={n.id} className="border-b border-slate-100 pb-3"><Employee n={n} demo={demo} />
          <p className={small}>{n.specialties.join(" / ")}</p>
          {n.availability.slice(0,1).map(a => <p key={a.id} className="mt-2 text-sm tabular-nums">{shift(a)}</p>)}
          {n.availability.length>1 && <details className="mt-2"><summary className={subtle}>Show {n.availability.length-1} more</summary>
            <div className="max-h-60 overflow-y-auto">{n.availability.slice(1).map(a=><p className="mt-2 text-sm tabular-nums" key={a.id}>{shift(a)}</p>)}</div>
          </details>}
        </div>)}
        <Link href={"/admin/staff"+suffix} className={subtle}>View agency staff →</Link>
      </aside>}
    {(applicants>0||needs>0) && <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold">
      {applicants>0 && <Link className="text-teal-800 hover:underline" href="/admin/staff?tab=applications#applications">Review {applicants} staff {applicants===1?"application":"applications"} →</Link>}
      {needs>0 && <Link href={"/admin/staff?tab=due"} className="text-amber-900 hover:underline">{needs} staff {needs===1?"member needs":"members need"} follow-up →</Link>}
    </div>}
  </AgencyShell>;
}
