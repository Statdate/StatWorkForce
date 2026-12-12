import { DashboardShell } from "@/components/dashboard-shell";
import { roster, shift } from "@/lib/agency";
import { requireAgencyAdmin } from "@/lib/dal";
import { card, input, Intro, line, type PageProps, pill, RoleFields, small } from "../../portal-ui";
import { AccessForm } from "../access-form";
import { AdminNav } from "../admin-nav";
import { Employee, work } from "../employee";

export default async function AgencyStaff({ searchParams }: PageProps) {
  const user = await requireAgencyAdmin();
  const { mode, tab, notice, q } = await searchParams;
  const demo = mode === "demo", due = tab === "due";
  const now = new Date(), nurses = await roster(demo);
  const search = q?.trim().toLowerCase() ?? "";
  const list = nurses.filter(n=>[n.firstName+" "+n.lastName,n.badgeNumber,n.nurseType,...n.serviceUnits,...n.specialties].some(s=>s?.toLowerCase().includes(search))).map(n => ({ n, reminders: work(n,now) })).filter(item => !due || item.reminders.length);
  return <DashboardShell roleLabel="Agency" userName={user.firstName} nav={<AdminNav current={due ? "/admin/staff?tab=due" : "/admin/staff"} hasAgencyAccess demo={demo} />}>
    <Intro title={due ? "Expiring & tasks" : "Agency staff"} path={due ? "/admin/staff?tab=due" : "/admin/staff"} demo={demo} notice={notice}
      subtitle={due ? "Expired, due in 60 days, missing licenses or files, and open work. Select a name to review." : "Select an employee to review documents, update specialties or assign a task."} />
    {!demo && !due && <details className={card + " mb-5"}><summary className="cursor-pointer font-semibold">Add employee</summary>
      <AccessForm kind="staff">
        <label>First name<input name="firstName" required maxLength={60} className={input} /></label>
        <label>Last name<input name="lastName" required maxLength={60} className={input} /></label>
        <RoleFields />
      </AccessForm>
    </details>}
    <form className="mb-5 flex flex-wrap items-center gap-3" action="/admin/staff">
      {demo && <input type="hidden" name="mode" value="demo" />}
      {due && <input type="hidden" name="tab" value="due" />}
      <input type="search" name="q" aria-label="Find staff" placeholder="Search by name, badge, unit or specialty" defaultValue={q} className="min-h-11 min-w-0 grow rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm" />
      <button className="min-h-11 rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white">Search</button>
      {search && <a href={"/admin/staff?"+(demo?"mode=demo&":"")+(due?"tab=due":"")} className="text-sm font-semibold text-teal-800 underline">Clear</a>}
    </form>
    <div className="space-y-4">
      {!list.length && <p className={card}>{search ? "No matching staff. Try another search." : due ? "No outstanding items." : "No staff in this view yet."}</p>}
      {list.map(({ n, reminders }) => <article key={n.id} className={card}>
        <div className={line}><Employee n={n} demo={demo} /><span className={pill}>{n.credentials.length} {n.credentials.length===1?"credential":"credentials"} · {n.agencyTasks.length} open {n.agencyTasks.length===1?"task":"tasks"}</span></div>
        <p className={small + " mt-2"}>{n.specialties.join(" / ")} · {n.phone || "No phone"} · {n.availability[0] ? shift(n.availability[0]) : "No availability posted"}</p>
        {reminders.length > 0 && <ul className="mt-3 space-y-1 rounded-lg bg-amber-50 p-3 text-sm text-amber-950">{reminders.map((r,i) => <li key={i}>{r}</li>)}</ul>}
      </article>)}
    </div>
  </DashboardShell>;
}
