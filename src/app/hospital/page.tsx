import {contractDates} from "@/lib/contract-calendar";
import {localDate} from "@/lib/shift-time";
import {expireOffers} from "@/lib/data/expire-offers";
import { RequestGroup } from "./request-group";
import { StaffingRefresh } from "@/app/staffing-refresh";
import { RefreshBoard } from "@/components/refresh-board";
import { SaveForm } from "../save-form";
import Link from "next/link";
import { DashboardShell } from "@/components/dashboard-shell";
import { clientUser } from "@/lib/agency";
import { prisma } from "@/lib/prisma";
import { cancelRequest, submitRequest } from "../agency-actions";
import { button, card, heading, input, Intro, line, type PageProps, pill, RoleFields, ShiftInfo, small, subtle, Times } from "../portal-ui";

export const metadata = { title: "Request staff | Stat Workforce" };

export default async function HospitalPage({ searchParams }: PageProps) {
  const { client, user } = await clientUser();
  const { tab, notice, edit } = await searchParams;

  const now = new Date();
  await expireOffers(now);
  const requests = await prisma.agencyRequest.findMany({
    where: { clientId: client.id, agencyListing:false }, orderBy: { createdAt: "desc" },
    include: { responses: {
      where:{matchedAt:{not:null},acceptedAt:{not:null},declinedAt:null},
      select:{worker:{select:{firstName:true,lastName:true}}},
      orderBy:{acceptedAt:"asc"}
    }, _count: { select: { responses: { where: { matchedAt: { not: null } } } } } },
  });
  const current = requests.find(r=>r.id===edit && !r.contractId && !r.closedAt && r.startsAt>now && !r._count.responses);
  const travel = current ? !!current.weeks : tab === "travel";
  const active = (r:typeof requests[number])=>!r.closedAt && (r.weeks ? contractDates(r.startsAt,r.weeks).last>=localDate(now) : r.endsAt>now);
  const groups = [
    { past: false, items: requests.filter(active).sort((a,b)=>+a.startsAt-+b.startsAt) },
    { past: true, items: requests.filter(r=>!active(r)) },
  ];
  return <DashboardShell roleLabel="Hospital" userName={user.firstName}>
    <StaffingRefresh/>
    <Intro title={client.facilityName} subtitle="Matching staff can see registry shifts and travel assignments. Stat Workforce confirms coverage." notice={notice} />
    <div className="grid items-start gap-6 lg:grid-cols-[1fr_1.05fr]">
      <section className={card}>
        <h2 className={heading}>{current ? "Edit request" : "Request staff"}</h2>
        {current ? <p className="my-4 text-sm">{travel?"Travel contract":"Registry shift"} · <Link href="/hospital" className={subtle}>Cancel editing</Link></p> : <div className="my-5 grid grid-cols-2 rounded-xl bg-slate-100 p-1 text-center text-sm font-semibold">
          {["Registry shift","Travel contract"].map((label,i) => <Link key={label} href={i ? "/hospital?tab=travel" : "/hospital"} className={"rounded-lg py-2.5 " + (travel === !!i ? "bg-white text-[#8b1020] shadow-sm" : "text-slate-600")}>{label}</Link>)}
        </div>}
        <SaveForm key={current?.id ?? String(travel)+requests.length} action={submitRequest} className="grid grid-cols-2 gap-4 text-sm font-semibold">
          <input type="hidden" name="kind" value={travel ? "travel" : "registry"} />
          {current && <input type="hidden" name="edit" value={current.id} />}
          <RoleFields specialty={current?.specialty} role={current?.nurseType} />
          <label>Unit<input className={input} name="unit" defaultValue={current?.unit} required maxLength={100} placeholder="Phase I recovery" /></label>
          <label>Staff needed<input className={input} name="quantity" type="number" min={1} max={100} defaultValue={current?.quantity ?? 1} required /></label>
          {travel && <>
            <label>Weeks<input className={input} type="number" name="weeks" min={1} max={52} defaultValue={current?.weeks ?? 13} required /></label>
            <label>Hours per week<input className={input} type="number" name="weeklyHours" min={1} max={168} defaultValue={current?.weeklyHours ?? 36} required /></label>
            <p className="col-span-2 text-teal-800">Enter the first shift of the contract below.</p>
          </>}
          <Times slot={current} />
          <label className="col-span-2">Private notes for Stat Workforce (optional)<textarea className={input} name="notes" defaultValue={current?.notes ?? ""} maxLength={500} placeholder="Coverage requirements only. No patient information." /></label>
          <button className={button + " col-span-2"}>{current ? "Save changes" : "Submit staffing request"}</button>
        </SaveForm>
      </section>
      <section className="space-y-4">
        <div className={line}><h2 className={heading}>Your requests</h2><RefreshBoard/></div>
        {!requests.length && <div className={card}><b>No requests yet</b><p className={small}>Your first submission will appear here with a status and staffing count.</p></div>}
        {requests.length > 0 && groups.map(({ past, items }) => (
          <RequestGroup key={past ? "past" : "current"} past={past} count={items.length}>
            {items.map(r => {
              const count = r._count.responses;
              const accepted=r.responses.length;
              const status = r.closedAt ? "Cancelled" : !active(r) ? "Ended" : count ? accepted+" of "+r.quantity+" accepted"+(count>accepted?" · "+(count-accepted)+" pending":"") : r.reviewedAt ? "Under review" : "Submitted";
              return <article key={r.id} className={card + " space-y-3"}>
                <div className={line}><b>{r.contractId?"Travel shift":r.weeks ? "Travel" : "Registry"}</b><span className={active(r)?pill:"rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600"}>{status}</span></div>
                <ShiftInfo item={r} />
                {!r.closedAt && accepted>0 && <div className="rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-teal-950">
                  <p className="text-xs font-semibold uppercase tracking-wide">Assigned staff</p>
                  <ul className="mt-1 space-y-1">
                    {r.responses.map(({worker},index)=><li key={index} className="break-words font-bold">
                      {worker.firstName} {worker.lastName}, {r.nurseType}
                    </li>)}
                  </ul>
                </div>}
                {r.notes && <p className={small + " break-words"}>{r.notes}</p>}
                {!r.contractId && !r.closedAt && !count && r.startsAt > now && <Link className={subtle} href={"/hospital?edit="+r.id}>Edit request</Link>}
                {!r.closedAt && count>0 && r.startsAt > now && <p className={small}>Contact Stat Workforce to change the shift.</p>}
                {!r.contractId && !r.closedAt && !count && r.startsAt > now && <details><summary className={subtle}>Cancel request</summary>
                  <form action={cancelRequest} className="mt-3"><button className={button} name="id" value={r.id}>Confirm cancellation</button></form>
                </details>}
              </article>;
            })}
          </RequestGroup>
        ))}
        <p className={small}>Pending offers are shown as counts. Stat Workforce confirms clearance separately. For changes, call <a href="tel:+16612353941" className={subtle}>(661) 235-3941</a>.</p>
      </section>
    </div>
  </DashboardShell>;
}
