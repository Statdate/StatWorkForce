import {PlanEditor,PlanOptions} from "./activation-plan";
import {activationSkills} from "@/lib/activation-skills";
import {specialties as skillLabels} from "@/lib/skills";
import { RecoveryForm } from "../../login/recover-staff/forms";
import { reminderMessage } from "@/lib/email-layout";
import { MailCheck } from "./mail-check";
import { roster, shift, team } from "@/lib/agency";
import { requireAgencyAdmin } from "@/lib/dal";
import { card, input, Intro, line, type PageProps, pill, RoleFields, StaffSpecialties, small } from "../../portal-ui";
import { InviteForm } from "../invite-form";
import { EnrollmentControls } from "./enrollment-controls";
import { mailReady } from "@/lib/staff-mail";
import { prisma } from "@/lib/prisma";
import { AgencyShell } from "../agency-shell";
import Link from "next/link";
import { checklist, tones, type Tone } from "@/lib/credential-tracker";
import { work } from "../employee";

export default async function AgencyStaff({ searchParams }: PageProps) {
  const user = await requireAgencyAdmin();
  const { tab, notice, q } = await searchParams;
  const demo = false, due = tab === "due";
  const now = new Date(), nurses = await roster(demo);
  const records=demo||due?[]:await prisma.staffEnrollment.findMany({
    orderBy:{createdAt:"desc"},
    select:{skillPlan:true,allowRecovery:true,declinedAt:true,id:true,workerId:true,firstName:true,lastName:true,email:true,specialty:true,additionalSpecialties:true,nurseType:true,preference:true,notes:true,expiresAt:true,sentAt:true}
  });
  const waiting=records.filter(r=>!r.declinedAt), declined=records.filter(r=>r.declinedAt);
  const pending=waiting.filter(w=>w.preference && !w.expiresAt).length;
  const search = q?.trim().toLowerCase() ?? "";
  const colors: [Tone,string][] = [["red","Needs action"],["yellow","Due or pending"],["green","Verified"]];
  const rosterRows = nurses.filter(n=>[n.firstName+" "+n.lastName,n.badgeNumber,n.email,n.nurseType,...n.serviceUnits,...n.specialties].some(s=>s?.toLowerCase().includes(search))).map(n => {
    const {rows,totals}=checklist(n,now);
    // Verified items approaching expiry belong in both filters.
    totals.green+=rows.filter(r=>r.tone==="yellow"&&r.record?.reviewStatus==="verified").length;
    return {n,reminders:work(n,now),rows,totals};
  }).filter(item => !due || item.reminders.length);
  const filter = (tab==="red" || tab==="yellow" || tab==="green") ? tab : undefined;
  const list = rosterRows.filter(row=>!filter || row.totals[filter]>0);
  function href(key?:string){
    const params=new URLSearchParams();
    if (q) params.set("q",q);
    if (key) params.set("tab",key);
    return "/admin/staff"+(params.size?"?"+params:"");
  }
  return <AgencyShell name={user.firstName} current={due ? "/admin/staff?tab=due" : "/admin/staff"}>
    <Intro title={due ? "Expiring & tasks" : "Agency staff"} notice={notice}
      subtitle={due ? "Missing, expired, pending review or due within 60 days · Open tasks" : "Select a name for credentials, availability and tasks."} />
    {!due&&<Link className="mb-4 inline-block font-semibold text-sm text-teal-800 underline" href="/admin/staff/skills-catalog">Browse all specialty skills checklists →</Link>}
    <div className="mb-4 grid items-start gap-3 empty:hidden sm:grid-cols-2">
    {!demo && !due && <details className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm open:col-span-full"><summary className="cursor-pointer font-semibold">Add employee</summary>
      <p className={small+" mt-2"}>The employee will use their email to sign in and create their own password. The invitation expires after 48 hours.</p>
      {!mailReady() && <p className="mt-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-950">Gmail setup is pending. You can create a private link now and resend by email once connected.</p>}
      <InviteForm label={mailReady()?"Add staff & send invitation":"Create invitation"}>
        <label>First name<input name="firstName" required maxLength={60} className={input} /></label>
        <label>Last name<input name="lastName" required maxLength={60} className={input} /></label>
        <label className="grow">Staff email<input autoComplete="off" type="email" name="email" required maxLength={254} className={input}/></label>
        <RoleFields single={false} />
        <StaffSpecialties />
        <details className="col-span-full rounded-lg bg-teal-50 p-3 text-sm text-teal-950">
          <summary className="cursor-pointer font-semibold">Onboarding checklist · Automatic at activation</summary>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>BLS and role-specific licenses. ACLS and PALS depend on the RN specialty.</li>
            <li>Physical, TB, respirator questionnaire and fit test, drug screening, titers and vaccine records.</li>
            <li>Work history, references, background checks, employment documents and training.</li>
          </ul>
          <p className="mt-2">Review each item on the staff record. Add hospital requirements and vaccine declinations separately when applicable.</p>
        </details>
        <PlanOptions labels={skillLabels}/>
      </InviteForm>
      <MailCheck />
    </details>}
    {!demo && !due && <Subscribers />}
    <details className="col-span-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm">
      <summary className="cursor-pointer font-semibold">Expiration emails · Preview reminder</summary>
      <p className="my-3">Active staff with email receive renewal dates for credentials and completed checks with a renewal date. A summary goes to anthony@statworkforce.com. The first check inside each window triggers a reminder at 60, 30, 14, 7 and 1 day, on the due date and once overdue.</p>
      {!mailReady() && <p>Email delivery is disabled until Gmail is connected.</p>}
      <p className={small}>Sample email · Buttons disabled</p>
      <iframe title="Sample credential reminder" sandbox="" className="h-[660px] w-full" srcDoc={reminderMessage([{label:"BLS",detail:"Due tomorrow",urgent:true},{label:"ACLS",detail:"Due in 30 days",urgent:false}]).html.replace("<head>","<head><style>a{pointer-events:none}</style>")}/>
    </details>
    </div>
    {records.length>0 && <details className={card+" mb-5 scroll-mt-4 open:space-y-3"} id="applications" open={tab==="applications"}>
      <summary className="cursor-pointer text-base font-bold marker:text-teal-700">Applications &amp; invitations ({waiting.length})
        {pending>0 && <span className="ml-2 inline-block rounded-full bg-amber-100 px-3 py-1 text-xs text-amber-950">{pending} awaiting review</span>}
      </summary>
      <p className={small}>Check each applicant’s identity and role before granting access. Active employees appear below after activation.</p>
      {waiting.map(w=><article key={w.id} className="mt-4 border-t border-slate-200 pt-4">
        <div className={line}><strong>{w.firstName} {w.lastName}</strong>
          <span className={pill}>{!w.expiresAt?w.preference?"Awaiting review":"Invitation revoked":w.expiresAt<now?"Expired":w.sentAt?"Sent via Gmail":"Email unconfirmed"}</span>
        </div>
        <p className={small}>{w.workerId && "Switch to email · "}{w.email} · {[w.specialty,...w.additionalSpecialties].join(" / ")} {w.nurseType} {w.preference && "· "+w.preference}</p>
        {w.workerId && w.expiresAt && w.expiresAt > now && <RecoveryForm id={w.id} email={w.email} allowed={w.allowRecovery} />}
        <PlanEditor id={w.id} plan={w.skillPlan} labels={skillLabels} defaults={activationSkills(
          nurses.find(n=>n.id===w.workerId)?.nurseType??w.nurseType,
          nurses.find(n=>n.id===w.workerId)?.specialties??[w.specialty,...w.additionalSpecialties],["AUTO"]
        )}/>
        {w.notes && <p className="mt-1 text-sm">{w.notes}</p>}
        <InviteForm id={w.id} label={w.expiresAt?"Resend invitation":w.preference?"Approve & invite":"Create new invitation"}/>
        <EnrollmentControls id={w.id} application={!!w.preference} invited={!!w.expiresAt} />
      </article>)}
      {!!declined.length && <details className="mt-4 border-t border-slate-200 pt-3">
        <summary className="cursor-pointer text-sm font-semibold">Declined ({declined.length})</summary>
        {declined.map(w=><article key={w.id} className="py-3 text-sm"><strong>{w.firstName} {w.lastName}</strong> · {w.email}
          <p>{[w.specialty,...w.additionalSpecialties].join(" / ")} · {w.preference}</p>
          <EnrollmentControls id={w.id} application declined />
        </article>)}
      </details>}
    </details>}
    {!due && <nav aria-label="Credential filters" className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
      <Link href={href()} aria-current={!filter?"page":undefined} className="rounded-xl bg-[#12293e] px-4 py-3 text-sm font-semibold text-white aria-[current=page]:ring-2 aria-[current=page]:ring-offset-2 aria-[current=page]:ring-slate-600">All staff <b className="block text-2xl">{rosterRows.length}</b></Link>
      {colors.map(([key,label])=><Link key={key} href={href(filter===key?undefined:key)} aria-current={filter===key?"page":undefined}
        className={tones[key]+" rounded-xl px-4 py-3 text-sm font-semibold aria-[current=page]:ring-2 aria-[current=page]:ring-offset-2"}>
        {label}<b className="block text-2xl">{rosterRows.reduce((total,row)=>total+row.totals[key],0)} <span className="text-xs font-medium">items</span></b>
      </Link>)}
    </nav>}
    <form className="mb-5 flex flex-wrap items-center gap-3" action="/admin/staff">
      {filter && <input type="hidden" name="tab" value={filter} />}
      {due && <input type="hidden" name="tab" value="due" />}
      <input type="search" name="q" aria-label="Find staff" placeholder="Name, email, badge, unit or specialty" defaultValue={q} className="min-h-11 min-w-0 grow rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm" />
      <button className="min-h-11 rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white">Search</button>
      {search && <a href={"/admin/staff?"+(due?"tab=due":"")} className="text-sm font-semibold text-teal-800 underline">Clear</a>}
    </form>
    <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
      {!list.length && <p className={card}>{filter ? "No staff match this credential filter." : search ? "No matching staff. Try another search." : due ? "No outstanding items." : "No staff in this view yet."}</p>}
      {list.map(({ n, reminders, totals, rows }) => <article key={n.id} className="px-4 py-3 hover:bg-slate-50 sm:px-5">
        <Link className="flex flex-wrap items-center justify-between gap-3 rounded-lg py-1" aria-label={n.firstName+" "+n.lastName+", "+n.nurseType} href={"/admin/staff/"+n.id}>
          <div className="flex min-w-0 items-center gap-3">
            <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-sky-100 font-semibold text-sky-900">{n.firstName[0]}{n.lastName[0]}</span>
            <div><strong className="text-teal-900">{n.firstName} {n.lastName}, {n.nurseType}</strong>
              <p className="text-sm text-slate-600">{n.specialties.join(" / ")} · {n.availability[0] ? shift(n.availability[0]) : "No availability posted"}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
            {colors.map(([key])=>totals[key]>0 && <span className={tones[key]+" rounded-full px-2.5 py-1.5"} key={key}>{totals[key]} {key==="red"?"to fix":key==="yellow"?"due or pending":"verified"}</span>)}
            {!rows.length && <span>No items</span>}<span className="pl-1 text-lg text-slate-500">→</span>
          </div>
        </Link>
        {!demo && !due && !n.email &&
          <details className="mt-3 rounded-xl bg-slate-50 p-3 text-sm"><summary className="font-semibold text-teal-900">Switch badge login to email</summary>
            <p className={small}>They’ll keep their password, credentials and schedule. Badge access continues until they confirm the new address. A matching application will be linked and its old invitation replaced. Pending skills checklists will be emailed after activation.</p>
            <InviteForm label="Invite to switch">
              <input type="hidden" name="existing" value={n.id}/>
              <label>Employee email<input type="email" name="email" required maxLength={254} className={input}/></label>
            </InviteForm>
          </details>}
        {reminders.length > 0 && <details open={due || !!notice || !!filter} className="mt-2"><summary className="text-sm font-semibold text-slate-600">{reminders.length} to review · {n.agencyTasks.length} open tasks</summary><ul className="mt-3 space-y-1 rounded-lg bg-amber-50 p-3 text-sm text-amber-950">{reminders.map((r,i) => <li key={i}>{r}</li>)}</ul></details>}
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
    where: { nextAttemptAt: null, acceptedAt: null, request: { OR:[{agencyListing:true},{client:{portalHospitalId:{not:null}}}], closedAt: null, startsAt: { gt: new Date() } } },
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
