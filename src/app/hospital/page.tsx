import Link from "next/link";
import { DashboardShell } from "@/components/dashboard-shell";
import { clientUser } from "@/lib/agency";
import { prisma } from "@/lib/prisma";
import { cancelRequest, submitRequest } from "../agency-actions";
import { button, card, heading, input, Intro, line, type PageProps, pill, RoleFields, ShiftInfo, small, subtle, Times } from "../portal-ui";

export const metadata = { title: "Request staff | Stat Workforce" };

export default async function HospitalPage({ searchParams }: PageProps) {
  const { client, user } = await clientUser();
  const { tab, notice } = await searchParams;
  const travel = tab === "travel";
  const now = new Date();
  const requests = await prisma.agencyRequest.findMany({
    where: { clientId: client.id }, orderBy: { createdAt: "desc" },
    include: { _count: { select: { responses: { where: { matchedAt: { not: null } } } } } },
  });
  return <DashboardShell roleLabel="Hospital" userName={user.firstName}>
    <Intro title={client.facilityName} subtitle="Request nursing coverage and track your facility’s requests." demo={client.isDemo} notice={notice} />
    <div className="grid items-start gap-6 lg:grid-cols-[1fr_1.05fr]">
      <section className={card}>
        <h2 className={heading}>Request staff</h2>
        <div className="my-5 grid grid-cols-2 rounded-xl bg-slate-100 p-1 text-center text-sm font-semibold">
          {["Registry shift","Travel contract"].map((label,i) => <Link key={label} href={i ? "/hospital?tab=travel" : "/hospital"} className={"rounded-lg py-2.5 " + (travel === !!i ? "bg-white text-[#8b1020] shadow-sm" : "text-slate-600")}>{label}</Link>)}
        </div>
        <form key={String(travel)} action={submitRequest} className="grid grid-cols-2 gap-4 text-sm font-semibold">
          <input type="hidden" name="kind" value={travel ? "travel" : "registry"} />
          <RoleFields />
          <label>Unit<input className={input} name="unit" required maxLength={100} placeholder="Phase I recovery" /></label>
          <label>Staff needed<input className={input} name="quantity" type="number" min={1} max={100} defaultValue={1} required /></label>
          {travel && <>
            <label>Weeks<input className={input} type="number" name="weeks" min={1} max={52} defaultValue={13} required /></label>
            <label>Hours per week<input className={input} type="number" name="weeklyHours" min={1} max={168} defaultValue={36} required /></label>
            <p className="col-span-2 text-teal-800">Enter the first shift of the contract below.</p>
          </>}
          <Times />
          <label className="col-span-2">Notes for Stat Workforce (optional)<textarea className={input} name="notes" maxLength={500} placeholder="Coverage requirements only. No patient information." /></label>
          <button className={button + " col-span-2"}>Submit staffing request</button>
        </form>
      </section>
      <section className="space-y-4">
        <h2 className={heading}>Your requests</h2>
        {!requests.length && <div className={card}><b>No requests yet</b><p className={small}>Your first submission will appear here with a status and staffing count.</p></div>}
        {requests.map(r => {
          const count = r._count.responses;
          const status = r.closedAt ? "Cancelled" : r.startsAt <= now ? "Past start" : count ? count + " of " + r.quantity + " matched" : r.reviewedAt ? "Under review" : "Submitted";
          return <article key={r.id} className={card + " space-y-3"}>
            <div className={line}><b>{r.weeks ? "Travel" : "Registry"}</b><span className={pill}>{status}</span></div>
            <ShiftInfo item={r} />
            {r.notes && <p className={small + " break-words"}>{r.notes}</p>}
            {!r.closedAt && !count && r.startsAt > now && <details><summary className={subtle}>Cancel request</summary>
              <form action={cancelRequest} className="mt-3"><button className={button} name="id" value={r.id}>Confirm cancellation</button></form>
            </details>}
          </article>;
        })}
        <p className={small}>Matches are preliminary. Stat Workforce confirms coverage separately. For changes, call <a href="tel:+16612353941" className={subtle}>(661) 235-3941</a>.</p>
      </section>
    </div>
  </DashboardShell>;
}
