import { MailCheck } from "./mail-check";
import { roster, shift, team } from "@/lib/agency";
import { requireAgencyAdmin } from "@/lib/dal";
import { card, input, Intro, line, type PageProps, pill, RoleFields, small } from "../../portal-ui";
import { InviteForm } from "../invite-form";
import { cancelInvitation } from "../../enrollment";
import { mailReady } from "@/lib/staff-mail";
import { prisma } from "@/lib/prisma";
import { AgencyShell } from "../agency-shell";
import { Employee, work } from "../employee";

export default async function AgencyStaff({ searchParams }: PageProps) {
  const user = await requireAgencyAdmin();
  const { mode, tab, notice, q } = await searchParams;
  const demo = mode === "demo", due = tab === "due";
  const now = new Date(), nurses = await roster(demo);
  const waiting=demo||due?[]:await prisma.staffEnrollment.findMany({
    orderBy:{createdAt:"desc"},
    select:{id:true,workerId:true,firstName:true,lastName:true,email:true,specialty:true,nurseType:true,preference:true,notes:true,expiresAt:true,sentAt:true}
  });
  const search = q?.trim().toLowerCase() ?? "";
  const list = nurses.filter(n=>[n.firstName+" "+n.lastName,n.badgeNumber,n.email,n.nurseType,...n.serviceUnits,...n.specialties].some(s=>s?.toLowerCase().includes(search))).map(n => ({ n, reminders: work(n,now) })).filter(item => !due || item.reminders.length);
  return <AgencyShell name={user.firstName} current={due ? "/admin/staff?tab=due" : "/admin/staff"} demo={demo}>
    <Intro title={due ? "Expiring & tasks" : "Agency staff"} path={due ? "/admin/staff?tab=due" : "/admin/staff"} demo={demo} notice={notice}
      subtitle={due ? "Missing, expired or due within 60 days · Open tasks" : "Select a name for credentials, availability and tasks."} />
    <div className="mb-4 grid items-start gap-3 empty:hidden sm:grid-cols-2">
    {!demo && !due && <details className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm open:col-span-full"><summary className="cursor-pointer font-semibold">Add employee</summary>
      <p className={small+" mt-2"}>The employee will use their email to sign in and create their own password. The invitation expires after 48 hours.</p>
      {!mailReady() && <p className="mt-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-950">Gmail setup is pending. You can create a private link now and resend by email once connected.</p>}
      <InviteForm label={mailReady()?"Add staff & send invitation":"Create invitation"}>
        <label>First name<input name="firstName" required maxLength={60} className={input} /></label>
        <label>Last name<input name="lastName" required maxLength={60} className={input} /></label>
        <label className="grow">Staff email<input autoComplete="off" type="email" name="email" required maxLength={254} className={input}/></label>
        <RoleFields />
      </InviteForm>
      <MailCheck />
    </details>}
    {!demo && !due && <Subscribers />}
    </div>
    {waiting.length>0 && <section className={card+" mb-5 scroll-mt-4"} id="applications">
      <h2 className="text-lg font-bold">Applications & invitations ({waiting.length})</h2>
      <p className={small}>Check each applicant’s identity and role before granting access. Active employees appear below after activation.</p>
      {waiting.map(w=><article key={w.id} className="mt-4 border-t border-slate-200 pt-4">
        <div className={line}><strong>{w.firstName} {w.lastName}</strong>
          <span className={pill}>{!w.expiresAt?w.preference?"Awaiting review":"Invitation revoked":w.expiresAt<now?"Expired":w.sentAt?"Sent via Gmail":"Email unconfirmed"}</span>
        </div>
        <p className={small}>{w.workerId && "Switch to email · "}{w.email} · {w.specialty} {w.nurseType} {w.preference && "· "+w.preference}</p>
        {w.notes && <p className="mt-1 text-sm">{w.notes}</p>}
        <InviteForm id={w.id} label={w.expiresAt?"Resend invitation":w.preference?"Approve & invite":"Create new invitation"}/>
        {w.expiresAt && <form action={cancelInvitation} className="mt-2"><button className="text-sm font-semibold text-slate-600 underline" name="request" value={w.id}>Revoke link</button></form>}
      </article>)}
    </section>}
    <form className="mb-5 flex flex-wrap items-center gap-3" action="/admin/staff">
      {demo && <input type="hidden" name="mode" value="demo" />}
      {due && <input type="hidden" name="tab" value="due" />}
      <input type="search" name="q" aria-label="Find staff" placeholder="Name, email, badge, unit or specialty" defaultValue={q} className="min-h-11 min-w-0 grow rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm" />
      <button className="min-h-11 rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white">Search</button>
      {search && <a href={"/admin/staff?"+(demo?"mode=demo&":"")+(due?"tab=due":"")} className="text-sm font-semibold text-teal-800 underline">Clear</a>}
    </form>
    <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
      {!list.length && <p className={card}>{search ? "No matching staff. Try another search." : due ? "No outstanding items." : "No staff in this view yet."}</p>}
      {list.map(({ n, reminders }) => <article key={n.id} className="px-4 py-3 sm:px-5">
        <div className={line}><Employee n={n} demo={demo} /><span className={pill}>{n.credentials.length} {n.credentials.length===1?"credential":"credentials"} · {n.agencyTasks.length} open {n.agencyTasks.length===1?"task":"tasks"}</span></div>
        <p className={small + " mt-2"}>{n.specialties.join(" / ")} · {n.availability[0] ? shift(n.availability[0]) : "No availability posted"}</p>
        {!demo && !due && !n.email &&
          <details className="mt-3 rounded-xl bg-slate-50 p-3 text-sm"><summary className="font-semibold text-teal-900">Switch badge login to email</summary>
            <p className={small}>They’ll keep their password, credentials and schedule. Badge access continues until they confirm the new address. Manage pending links under Applications & invitations.</p>
            <InviteForm label="Invite to switch">
              <input type="hidden" name="existing" value={n.id}/>
              <label>Employee email<input type="email" name="email" required maxLength={254} className={input}/></label>
            </InviteForm>
          </details>}
        {reminders.length > 0 && <details open={due || !!notice} className="mt-2"><summary className="text-sm font-semibold text-amber-900">{reminders.length} to review · {reminders[0]}</summary><ul className="mt-3 space-y-1 rounded-lg bg-amber-50 p-3 text-sm text-amber-950">{reminders.map((r,i) => <li key={i}>{r}</li>)}</ul></details>}
      </article>)}
    </div>
  </AgencyShell>;
}

async function Subscribers() {
  const people = await prisma.user.findMany({
    where: { ...team(false), email: { not: null }, jobSubscriptions: { some: {} } },
    orderBy: { lastName: "asc" },
    select: { firstName: true, lastName: true, email: true, nurseType: true, specialties: true,
      jobSubscriptions: { select: { kind: true, email: true } } },
  });
  const list = people.map(p => ({
    ...p, kinds: p.jobSubscriptions.filter(s => s.email === p.email).map(s => s.kind),
  })).filter(p => p.kinds.length);
  const failed = await prisma.jobAlert.count({
    where: { nextAttemptAt: null, acceptedAt: null, request: { closedAt: null, startsAt: { gt: new Date() } } },
  });
  return <details className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm open:col-span-full" id="subscribers">
    <summary className="font-semibold">Job alert subscribers ({list.length}){failed > 0 &&
      <span className="ml-2 text-sm text-red-900">{failed} undelivered</span>}</summary>
    <div className="mt-3 flex flex-wrap gap-2">
      <span className={pill}>Travel jobs · {list.filter(p => p.kinds.includes("TRAVEL")).length}</span>
      <span className={pill}>Registry shifts · {list.filter(p => p.kinds.includes("REGISTRY")).length}</span>
    </div>
    <p className={small + " mt-2"}>Active staff who opted in receive individual emails for new openings in their role and specialty.</p>
    {failed > 0 && <p className="mt-2 text-sm text-red-900">Some alerts couldn’t be sent after three attempts. Check the Gmail connection under Add employee.</p>}
    <ul className="mt-2 max-h-80 divide-y divide-slate-100 overflow-y-auto">
      {list.map(p => <li key={p.email} className={line + " py-3 text-sm"}>
        <div className="min-w-0 [overflow-wrap:anywhere]">
          <b>{p.firstName} {p.lastName} · {p.nurseType}</b> · {p.specialties.join(" / ")}
          <p className={small}>{p.email}</p>
        </div>
        <span className={pill}>{p.kinds.length === 2 ? "Travel + registry" : p.kinds[0] === "TRAVEL" ? "Travel" : "Registry"}</span>
      </li>)}
    </ul>
  </details>;
}
