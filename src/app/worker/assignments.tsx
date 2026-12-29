import {OnboardingPanel} from "@/components/onboarding-panel";
import {contractDates} from "@/lib/contract-calendar";
import {expireOffers} from "@/lib/data/expire-offers";
import {deadlineList,deadlineSelect,dueLabel,dueStyle} from "@/lib/staff-deadlines";
import { revalidatePath } from "next/cache";
import { punchForUser, timecards } from "@/lib/data/agency-clock";
import { StaffingRefresh } from "@/app/staffing-refresh";
import { hospitalShifts, responseWindow } from "@/lib/staff-openings";
import { checkSelect, isDeclination } from "@/lib/check-catalog";
import { daysLeft, checklist } from "@/lib/credential-tracker";
import { AssignmentBoard, type Listing } from "./assignment-board";
import { EmailAlerts } from "./email-alerts";
import { localDate,shiftHours } from "@/lib/shift-time";
import { SaveForm } from "../save-form";
import Link from "next/link";
import { DashboardShell } from "@/components/dashboard-shell";
import { activeMatches, signupIssue, clientSummary, demoId, shift, staffUser } from "@/lib/agency";
import { prisma } from "@/lib/prisma";
import { availability, removeAvailability } from "../agency-actions";
import { button, card, heading, Intro, line, type Query, small, StaffNav, subtle, Times } from "../portal-ui";

async function recordTime(requestId: string, sequence: number, kind: string) {
  "use server";
  const worker = await staffUser();
  const error = await punchForUser(worker.id, {requestId, sequence, kind});
  revalidatePath("/worker");
  if (error) return {error};
  revalidatePath("/admin/timecards");
}

function ShiftClock({cards}: {cards: Awaited<ReturnType<typeof timecards>>}) {
  const active = cards.filter(c => c.actions.length);
  const completed = cards.find(c => c.state === "Completed");
  if (!active.length && !completed) return null;
  const working = active.some(c => c.punches.length);
  return <section aria-label="Time clock" className={card + " mb-4 space-y-3"}>
    <div className={line}><h2 className={heading}>Time clock</h2><Link className={subtle} href="/worker/timecards">View timecards</Link></div>
    {active.map(c => <article key={c.requestId} className="space-y-2 border-t border-slate-200 pt-3">
      <h3 className="font-bold">{c.facility} · {c.unit}</h3>
      <p className={small}>{c.when}</p>
      <p role="status" className="text-sm font-semibold text-teal-900">{c.state === "Scheduled" ? "Confirmed" : c.state}</p>
      {c.punches.map((p,i) => <p className={small} key={i}>{p.label} · {p.time}</p>)}
      {working && !c.punches.length ? <p className={small}>Clock out of your open shift first.</p> :
        <div className="flex flex-wrap gap-2">{c.actions.map(a =>
          <SaveForm key={a.kind + c.punches.length} className="m-0"
            action={recordTime.bind(null, c.requestId, c.punches.length + 1, a.kind)}>
            <button type="submit" className={button}>{a.label}</button>
          </SaveForm>)}</div>}
    </article>)}
    {completed && <p className={small}>Last clock out · {completed.facility} · {completed.punches.at(-1)?.time}</p>}
  </section>;
}

async function AssignmentHistory({workerId}:{workerId:string}){
  const now=new Date();
  const history=await prisma.agencyResponse.findMany({where:{workerId,OR:[{acceptedAt:{not:null},request:{OR:[{endsAt:{lt:now}},{closedAt:{not:null}}]}},{declinedAt:{not:null}}],request:{client:{isDemo:false}}},orderBy:{request:{startsAt:"desc"}},take:100,select:{acceptedAt:true,declinedAt:true,request:{select:{id:true,startsAt:true,endsAt:true,contractId:true,closedAt:true,weeks:true,unit:true,specialty:true,client:{select:{facilityName:true,city:true,state:true}}}}}});
  return <section className={card+" space-y-3"}><h2 className={heading}>Assignment history</h2><p className={small}>Previous offers and accepted assignments. Review recorded hours separately.</p>
    {!history.length&&<p className={small}>No previous assignments to display.</p>}
    {history.map(({request:r,declinedAt,acceptedAt})=><div key={r.id} className="flex flex-wrap items-start justify-between gap-2 border-t border-slate-200 pt-3 text-sm"><div><p className="font-semibold">{r.client.facilityName} · {r.specialty}</p><p className={small}>{shift(r)} · {r.unit}</p><span className="text-xs font-semibold text-teal-800">{declinedAt?"Offer declined":r.closedAt?"Cancelled":r.weeks&&contractDates(r.startsAt,r.weeks).last>=localDate(now)?"Travel contract through "+contractDates(r.startsAt,r.weeks).last:r.contractId?"Travel shift":"Previously accepted"}</span></div>{acceptedAt&&!declinedAt&&<Link className={subtle} href={"/worker/timecards?shift="+r.id}>Review timecard</Link>}</div>)}
    <Link className={subtle} href="/worker/portal/resources#documents">View published contract documents</Link>
  </section>;
}

export async function Assignments({ query, view="home" }: { query: Query;view?:"home"|"jobs"|"assignments" }) {
  const user = await staffUser();
  const demo = user.hospitalId === demoId, now = new Date();
  await expireOffers(now);
  const cards=demo?[]:await timecards(user.id);
  const profile = await prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: {
      deadlines:deadlineSelect,responses: activeMatches(now),
      jobSubscriptions: { where: { email: user.email ?? "" }, select: { kind: true } },
      assessments:{where:{closedAt:null},select:{id:true,specialty:true,submittedAt:true,approvedAt:true,expires:true}},
      nurseType: true, specialties: true, agencyChecks:{where:{active:true},select:checkSelect}, credentialChecklist:true,
      credentials:{where:{deletedAt:null},select:{id:true,type:true,customName:true,reviewStatus:true,fileName:true,expirationDate:true}}, availability: { where: { endsAt: { gt: now } }, orderBy: { startsAt: "asc" } },
      agencyTasks: { where: { doneAt: null }, orderBy: { dueAt: "asc" } },
    } });
  const requests = await prisma.agencyRequest.findMany({
      where: { OR:[{agencyListing:true},hospitalShifts(profile),{responses:{some:{workerId:user.id,OR:[{matchedAt:{not:null}},{interestedAt:{not:null}}]}}}], AND:[responseWindow(now),{OR:[{startsAt:{gt:now}},{responses:{none:{workerId:user.id,matchedAt:{not:null}}}}]}], closedAt: null, client: { isDemo: demo, archivedAt: null, status: { not: "INACTIVE" } } },
      orderBy: [{ startsAt: "asc" }, { id: "asc" }],
      select: { id: true, contractId:true, agencyListing:true, specialty: true, nurseType: true, unit: true, startsAt: true, endsAt: true, weeks: true, weeklyHours: true, quantity: true, client: {select:{...clientSummary.select,state:true}},
        responses: { where: { workerId: user.id }, select: { interestedAt:true, matchedAt: true, acceptedAt:true } },
        _count: { select: { responses: { where: { matchedAt: { not: null } } } } },
      },
    });
  const {rows,totals:{red,yellow}}=checklist(profile,now);
  const today=localDate(now);
  const {items}=deadlineList(rows,profile.assessments,profile.deadlines);
  const tasks=[...items,...profile.agencyTasks.map(t=>({id:t.id,name:t.title,due:t.dueAt.toISOString().slice(0,10),href:""}))].sort((a,b)=>(a.due||"9999").localeCompare(b.due||"9999"));
  const editing = profile.availability.find(a => a.id === query.edit);

  const dates = new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", weekday: "short", month: "short", day: "numeric", year: "numeric" });
  const listings: Listing[] = requests.filter(r => r.responses[0]?.matchedAt || r.responses[0]?.interestedAt || r.quantity > r._count.responses).map(r => {
    const mine = r.responses[0]?.matchedAt || r.responses[0]?.interestedAt ? r.responses[0] : undefined;
    const travel = !!r.weeks;
    const open = r.quantity - r._count.responses;
    const reason = signupIssue(profile,r);
    return {
      id: r.id, role: r.specialty + " " + r.nurseType, unit:r.unit, travel, contractShift:!!r.contractId,
      facility: r.client.facilityName, city: r.client.city || "",state:r.client.state,
      date: (r.startsAt<=now?"In progress · Remaining hours only · ":"")+dates.format(r.startsAt), hours: shiftHours(r),
      duration: travel ? r.weeks + (r.weeks === 1 ? " week" : " weeks") + " · " + r.weeklyHours + " h/week" : "",
      offer:mine?.matchedAt && !mine.acceptedAt ? mine.matchedAt.toISOString() : null,
      status: mine?.acceptedAt ? (!travel && mine.matchedAt ? "Confirmed · Clock in at shift start":"Confirmed · Review contract schedule") : mine?.matchedAt ? "Response needed" : mine && !open ? "Fully matched" :
        mine ? travel ? "Interest sent" : "Volunteered" : open + " open",
      activity: !!mine, matched: !!mine?.matchedAt,
      reason,
      available: !travel && !mine && !reason && profile.availability.some(a => a.startsAt <= r.startsAt && a.endsAt >= r.endsAt),
    };
  });
  return <DashboardShell roleLabel="Agency staff" userName={user.firstName} nav={<StaffNav active={view}/>}>
    <StaffingRefresh/>
    <Intro title={view==="assignments"?"My assignments":view==="jobs"?"Find jobs":"Available assignments"} subtitle={[user.firstName,profile.nurseType,...profile.specialties].join(" · ")} />
    {view==="home"&&<OnboardingPanel key={user.id}/>}
    {view==="home"&&<section className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
      {[
        ["Jobs",listings.filter(l=>!l.activity).length,"/worker/portal/jobs","Open opportunities"],
        ["Assignments",listings.filter(l=>l.activity).length,"/worker/portal/assignments","Your current activity"],
        ["Tasks",tasks.length,"/worker/portal/tasks","Items needing action"],
        ["Skills",profile.assessments.filter(a=>!a.submittedAt).length,"/worker/skills","Checklists to finish"],
      ].map(([title,count,url,desc])=><Link href={String(url)} key={String(title)} className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm hover:border-teal-600 sm:p-4"><p className="text-xs font-semibold text-slate-600">{title}</p><p className="my-1 text-2xl font-bold text-[#8b1020]">{count}</p><p className="text-xs text-slate-600">{desc}</p></Link>)}
    </section>}
    <div className="mb-3 -mt-3 lg:hidden">
      <a href="#email-alerts" className={subtle}>Manage email alerts</a>
    </div>
    <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1.85fr)_minmax(19rem,1fr)]">
      <div className="min-w-0 space-y-4">
        {!demo && <ShiftClock cards={cards} />}
        <AssignmentBoard listings={listings} activeIds={cards.map(c=>c.requestId)} defaultTab={view==="assignments"?"activity":view==="jobs"?(listings.some(j=>!j.activity&&!j.travel)?"registry":"travel"):undefined}/>
        {view==="assignments"&&<AssignmentHistory workerId={user.id}/> }
      </div>
      <aside className="min-w-0 space-y-5">
        {profile.agencyChecks.some(c=>isDeclination(c.key)&&!c.signedAt)&&<Link href="/worker/credentials" className="block rounded-xl bg-teal-900 p-4 font-semibold text-white">Occupational health · Review forms →</Link>}
        {profile.assessments.some(a=>!a.submittedAt||a.approvedAt&&a.expires&&daysLeft(a.expires,now)<=60)&&<Link href="/worker/skills" className="block rounded-xl bg-teal-100 p-4 text-sm font-semibold text-teal-950">Complete your skills checklist →</Link>}
        {(red+yellow)>0 && <Link href="/worker/credentials" className="block rounded-xl bg-amber-100 p-4 text-sm font-semibold text-amber-950">Review credentials →<br/>{red} need action · {yellow} due soon or pending</Link>}
        <EmailAlerts email={demo ? null : user.email} kinds={profile.jobSubscriptions.map(s => s.kind)} />
        <section id="availability" className={card + " space-y-4"}>
          <h2 className={heading}>My availability</h2>
          <p className={small}>Choose multiple dates or repeat your hours by weekday.</p>
          <Link className={button+" block text-center"} href="/worker/availability">Open availability calendar</Link>
          <p className="text-sm font-bold">{profile.availability.length ? "Upcoming hours ("+profile.availability.length+")" : "No upcoming hours"}</p>
          {(editing?[editing]:profile.availability.slice(0,3)).map(a => <form key={a.id} action={removeAvailability} className="rounded-xl bg-teal-50 p-3 text-sm">
            <p className="font-medium tabular-nums">{shift(a)}</p><div className={line+" mt-2"}><Link className={subtle} href={"/worker?edit="+a.id+"#availability"}>Edit</Link><details><summary className={subtle}>Remove</summary><button name="remove" value={a.id} className="mt-2 rounded-lg bg-red-900 px-3 py-2 font-semibold text-white">Confirm removal</button></details></div>
          </form>)}
          {profile.availability.length>3 && <Link className={subtle+" block"} href="/worker/availability#saved">View all saved hours</Link>}
          <h3 className="border-t border-slate-100 pt-4 font-bold">{editing?"Edit hours":"Add one date"}</h3>
          {editing && <Link className={subtle} href="/worker#availability">Cancel editing</Link>}
          <SaveForm key={editing?.id ?? profile.availability.length} action={availability} className="grid grid-cols-2 gap-3 text-sm font-semibold">
            {editing && <input type="hidden" name="edit" value={editing.id} />}
            <Times slot={editing} /><button className={button + " col-span-2"}>{editing?"Update availability":"Save availability"}</button>
          </SaveForm>
        </section>
        <section className={card + " space-y-3"}><h2 className={heading}>To do</h2>
          {!tasks.length && <p className={small}>No open tasks.</p>}
          {tasks.map(t=><div key={t.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 text-sm">
            {t.href?<Link className={subtle} href={t.href}>{t.name}</Link>:<span>{t.name}</span>}
            {t.due&&<span className={dueStyle(t.due,today)}>{dueLabel(t.due,today)}</span>}
          </div>)}
          <Link className={subtle} href="/worker/portal/tasks">Open full task center</Link>
        </section>
      </aside>
    </div>
  </DashboardShell>;
}
