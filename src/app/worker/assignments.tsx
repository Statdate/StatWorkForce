import { RefreshBoard } from "@/components/refresh-board";
import { SaveForm } from "../save-form";
import Link from "next/link";
import { DashboardShell } from "@/components/dashboard-shell";
import { clientSummary, dateOnly, demoId, shift, staffUser } from "@/lib/agency";
import { prisma } from "@/lib/prisma";
import { availability, removeAvailability, respond } from "../agency-actions";
import { button, card, heading, Intro, line, pill, type Query, ShiftInfo, small, StaffNav, subtle, Times } from "../portal-ui";

export async function Assignments({ query }: { query: Query }) {
  const user = await staffUser();
  const demo = user.hospitalId === demoId, now = new Date();
  const [profile, requests] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: {
      nurseType: true, specialties: true, availability: { where: { endsAt: { gt: now } }, orderBy: { startsAt: "asc" } },
      agencyTasks: { where: { doneAt: null }, orderBy: { dueAt: "asc" } },
    } }),
    prisma.agencyRequest.findMany({
      where: { startsAt: { gt: now }, closedAt: null, client: { isDemo: demo, archivedAt: null, status: { not: "INACTIVE" } } },
      orderBy: { startsAt: "asc" },
      select: { id: true, specialty: true, nurseType: true, unit: true, startsAt: true, endsAt: true, weeks: true, weeklyHours: true, quantity: true, client: clientSummary,
        responses: { where: { workerId: user.id }, select: { matchedAt: true, interestedAt: true } },
        _count: { select: { responses: { where: { matchedAt: { not: null } } } } },
      },
    }),
  ]);
  const editing = profile.availability.find(a => a.id === query.edit);
  const groups=[
    {id:"responses",title:"My responses & matches",list:requests.filter(r=>r.responses.length)},
    {id:"registry",title:"Registry shifts",list:requests.filter(r=>!r.responses.length && !r.weeks && r._count.responses<r.quantity)},
    {id:"travel",title:"Travel contracts",list:requests.filter(r=>!r.responses.length && r.weeks && r._count.responses<r.quantity)},
  ].filter(g=>g.id!=="responses" || g.list.length);
  return <DashboardShell roleLabel="Agency staff" userName={user.firstName} nav={<StaffNav />}>
    <Intro title="Available assignments" subtitle={"Welcome, " + user.firstName + " · " + profile.nurseType + " · " + profile.specialties.join(" / ")} demo={demo} notice={query.notice} />
    <div className="grid items-start gap-6 lg:grid-cols-[1.65fr_1fr]">
      <div className="min-w-0 space-y-7">
        <nav aria-label="Jump to assignments" className={line}>
          <div className="flex flex-wrap gap-2">
            {groups.map(g=><a key={g.id} className="rounded-full border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:border-teal-600" href={"#"+g.id}>{g.id==="responses"?"My activity":g.id==="registry"?"Registry":"Travel"} · {g.list.length}</a>)}
          </div><RefreshBoard/>
        </nav>
        {groups.map(({id,title,list}) => {
          return <section key={id} className="scroll-mt-4 space-y-3" id={id}>
            <h2 className={heading}>{title}</h2>
            {!list.length && <p className={card + " text-sm text-slate-600"}>No open {id==="travel" ? "contracts" : "shifts"} right now.</p>}
            {list.map(r => {
              const travel=!!r.weeks, mine = r.responses[0], eligible = profile.nurseType === r.nurseType && profile.specialties.includes(r.specialty);
              return <article key={r.id} className={card + " space-y-4"}>
                <div className={line}><div>{mine && <p className="mb-1 text-xs font-bold uppercase tracking-wide text-teal-800">{travel?"Travel":"Registry"}</p>}<b>{r.client.facilityName}</b><p className={small}>{r.client.city}</p></div>
                  <span className={pill}>{mine?.matchedAt ? "Matched · pending confirmation" : mine && r._count.responses >= r.quantity ? "Fully matched" : mine ? travel ? "Interest sent" : "Volunteered" : (r.quantity-r._count.responses) + " open"}</span>
                </div>
                <ShiftInfo item={r} />
                {!mine?.matchedAt && (mine || eligible ? <form action={respond}>
                  <input type="hidden" name="id" value={r.id} />
                  {mine ? <button name="withdraw" value="yes" className={subtle}>Withdraw response</button> :
                    <button className={button}>{travel ? "Submit interest" : "Volunteer for this shift"}</button>}
                </form> : <p className={small}>Contact Stat Workforce to update your role or specialty for this opening.</p>)}
              </article>;
            })}
          </section>;
        })}
        <p className={small}>Wait for confirmation from Stat Workforce before reporting. For travel, confirm the full schedule and pay package separately.</p>
      </div>
      <aside className="space-y-5">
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
          {!profile.agencyTasks.length && <p className={small}>No open tasks.</p>}
          {profile.agencyTasks.map(t => <p key={t.id} className={small}>{t.title} · Due {dateOnly(t.dueAt)}</p>)}
          <Link className={subtle} href="/worker/credentials">Manage credentials</Link>
        </section>
      </aside>
    </div>
  </DashboardShell>;
}
