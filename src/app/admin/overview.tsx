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
  const [requests, nurses] = await Promise.all([
    prisma.agencyRequest.findMany({
      where: { closedAt: null, startsAt: { gt: now }, client: { isDemo: demo, archivedAt: null, status: { not: "INACTIVE" } }, ...(query.client ? { clientId: query.client } : {}) },
      include: { client: clientSummary, responses: true }, orderBy: { startsAt: "asc" },
    }), roster(demo),
  ]);
  const available = nurses.filter(n => n.availability.length);
  const needs = nurses.filter(n => work(n,now).length > 0).length;
  const suffix = demo ? "?mode=demo" : "";
  const pending = requests.filter(r => !r.reviewedAt).length;
  const open = requests.reduce((sum,r) => sum + r.quantity - r.responses.filter(a => a.matchedAt).length, 0);
  return <DashboardShell roleLabel="Agency" userName={user.firstName} nav={<AdminNav current="/admin" hasAgencyAccess demo={demo} />}>
    <Intro title="Hospital requests" subtitle="Review shift needs, compare availability and match staff. All times Pacific." path="/admin" notice={query.notice} demo={demo} />
    <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
      {[[pending,"New requests"],[open,"Open positions"],[available.length,"Staff available"],[requests.flatMap(r => r.responses).filter(r => r.interestedAt && !r.matchedAt).length,"Staff responses"]].map(([count,title]) =>
        <div key={title} className="rounded-xl bg-[#13293e] px-5 py-4 text-white"><div className="text-3xl font-bold">{count}</div><p className="text-sm text-slate-200">{title}</p></div>)}
    </div>
    {query.client && <Link className={subtle + " mb-4 inline-block"} href={"/admin"+suffix}>Show all facilities</Link>}
    <div className="grid items-start gap-6 lg:grid-cols-[1.8fr_1fr]">
      <section className="min-w-0 space-y-4">
        {!requests.length && <div className={card + " space-y-3"}>
          <h2 className={heading}>No upcoming requests</h2>
          <p className={small}>Requests appear here when a hospital submits a shift or contract. This board checks for updates every 20 seconds.</p>
          <div className={line}><Link className={button} href="/admin/hospitals">Open Hospital CRM</Link><Link className={subtle} href="/admin/demo">Try the demo logins</Link></div>
        </div>}
        {requests.map(r => {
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
      <aside className={card + " space-y-4"}>
        <h2 className={heading}>Nurse availability</h2>
        {!available.length && <p className={small}>When staff post hours, you’ll see them here.</p>}
        {available.map(n => <div key={n.id} className="border-b border-slate-100 pb-3"><Employee n={n} demo={demo} />
          <p className={small}>{n.specialties.join(" / ")}</p>
          {n.availability.map(a => <p key={a.id} className="mt-2 text-sm">{shift(a)}</p>)}
        </div>)}
        {needs > 0 && <Link href={"/admin/staff?tab=due"+(demo?"&mode=demo":"")} className="block rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-950">{needs} staff {needs===1?"member needs":"members need"} follow-up →</Link>}
        <Link href={"/admin/staff"+suffix} className={subtle}>View agency staff</Link>
      </aside>
    </div>
  </DashboardShell>;
}
