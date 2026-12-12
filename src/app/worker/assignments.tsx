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
  return <DashboardShell roleLabel="Agency staff" userName={user.firstName} nav={<StaffNav />}>
    <Intro title="Available assignments" subtitle={"Welcome, " + user.firstName + " · " + profile.nurseType + " · " + profile.specialties.join(" / ")} demo={demo} notice={query.notice} />
    <div className="grid items-start gap-6 lg:grid-cols-[1.65fr_1fr]">
      <div className="min-w-0 space-y-7">
        <nav className="flex flex-wrap gap-4 text-sm"><a href="#registry" className={subtle}>Registry</a><a href="#travel" className={subtle}>Travel</a><a href="#availability" className={subtle}>My availability</a></nav>
        {[false,true].map(travel => {
          const list = requests.filter(r => !!r.weeks === travel && (r.responses.length || r._count.responses < r.quantity));
          return <section key={String(travel)} className="space-y-3" id={travel ? "travel" : "registry"}>
            <h2 className={heading}>{travel ? "Travel contracts" : "Registry shifts"} <span className={pill}>{list.length}</span></h2>
            {!list.length && <p className={card + " text-sm text-slate-600"}>No open {travel ? "contracts" : "shifts"} right now.</p>}
            {list.map(r => {
              const mine = r.responses[0], eligible = profile.nurseType === r.nurseType && profile.specialties.includes(r.specialty);
              return <article key={r.id} className={card + " space-y-4"}>
                <div className={line}><div><b>{r.client.facilityName}</b><p className={small}>{r.client.city}</p></div>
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
            <p>{shift(a)}</p><Link className={subtle+" mr-4"} href={"/worker?edit="+a.id+"#availability"}>Edit</Link><button name="remove" value={a.id} className={subtle}>Remove</button>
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
