import type { Metadata } from "next";
import Link from "next/link";
import { DashboardShell } from "@/components/dashboard-shell";
import { requireRole } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { AdminNav } from "./admin-nav";
import { addStaffingNeed, fillStaffingSlot, reopenStaffingSlot } from "./staffing-actions";
import { canCover, facilities, roster, specialties } from "./staffing-options";

export const metadata: Metadata = { title: "Staffing board | Stat Workforce" };

const filters = [
  { value: "all", label: "All slots" },
  { value: "open", label: "Open slots" },
  { value: "filled", label: "Filled slots" },
] as const;

const notices: Record<string, string> = {
  "need-added": "Staffing need added.",
  filled: "Slot filled.",
  reopened: "Slot reopened.",
  invalid: "Check the required fields and try again.",
  "invalid-time": "Choose valid Pacific times. The shift must end after it starts and last no more than 24 hours. During a clock change, choose an unambiguous time.",
  overlap: "This sample nurse is already assigned to an overlapping shift.",
  unavailable: "The slot or assignment has changed. Review the board and try again.",
};

const day = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric", timeZone: "America/Los_Angeles" });
const clock = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/Los_Angeles" });
const input = "mt-1 block min-h-11 w-full min-w-0 rounded-lg border border-slate-400 bg-white px-3 py-2 text-base text-slate-900";
const actionButton = "min-h-11 rounded-lg bg-[#9b1017] px-4 py-2 text-sm font-semibold text-white hover:bg-[#810e13]";

function ShiftTime({ start, end }: { start: Date; end: Date }) {
  const startDay = day.format(start);
  const endDay = day.format(end);
  return (
    <p className="mt-1 text-sm text-slate-700">
      {startDay} · <time dateTime={start.toISOString()}>{clock.format(start)}</time>
      {" – "}
      <time dateTime={end.toISOString()}>{endDay === startDay ? "" : endDay + ", "}{clock.format(end)}</time> PT
    </p>
  );
}

function AddNeed() {
  return (
    <section id="add-staffing-need" className="mt-8 scroll-mt-4 rounded-xl border border-slate-200 bg-white p-5 sm:p-6" aria-labelledby="new-need">
      <h2 id="new-need" className="text-xl font-semibold">Add a staffing need</h2>
      <p className="mt-1 text-sm text-slate-600">Enter the start and end in Pacific time. For an overnight shift, select the next date for the end.</p>
      <form action={addStaffingNeed} className="mt-4 grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <label className="min-w-0 text-sm font-medium">
          Sample hospital
          <select className={input} name="facilityKey" required>
            {Object.entries(facilities).map(([key, facility]) => <option key={key} value={key}>{facility.name}</option>)}
          </select>
        </label>
        <label className="min-w-0 text-sm font-medium">
          Specialty
          <select className={input} name="specialty" required>
            {specialties.map((specialty) => <option key={specialty}>{specialty}</option>)}
          </select>
        </label>
        <label className="min-w-0 text-sm font-medium">
          Slots needed
          <input className={input} type="number" required name="count" min={1} max={12} defaultValue={1} />
        </label>
        <label className="min-w-0 text-sm font-medium">
          Shift starts
          <input className={input} type="datetime-local" name="starts" required />
        </label>
        <label className="min-w-0 text-sm font-medium">
          Shift ends
          <input className={input} type="datetime-local" name="ends" required />
        </label>
        <button className={actionButton}>Add staffing need</button>
      </form>
    </section>
  );
}

export default async function StaffingBoard({ searchParams }: { searchParams: Promise<{ view?: string; result?: string }> }) {
  const user = await requireRole("ADMIN");
  const [query, needs] = await Promise.all([
    searchParams,
    prisma.staffingNeed.findMany({
      where: { hospitalId: user.hospitalId },
      orderBy: [{ startTime: "asc" }, { id: "asc" }],
      include: { slots: { orderBy: { position: "asc" } } },
    }),
  ]);

  const view = filters.find(({ value }) => value === query.view)?.value ?? "all";
  const notice = query.result && Object.hasOwn(notices, query.result) ? notices[query.result] : null;
  const counts = needs.reduce((totals, need) => {
    const filled = need.slots.filter((slot) => slot.nurseKey !== null).length;
    return { filled: totals.filled + filled, open: totals.open + need.slots.length - filled };
  }, { filled: 0, open: 0 });
  const visible = needs.map((need) => ({
    ...need,
    visibleSlots: need.slots.filter((slot) => view === "all" || (view === "open" ? !slot.nurseKey : !!slot.nurseKey)),
  })).filter((need) => need.visibleSlots.length);

  return (
    <DashboardShell roleLabel="Admin" userName={`${user.firstName} ${user.lastName}`} nav={<AdminNav current="/admin" />}>
      <div className="text-slate-900 [color-scheme:light]">
        <div className="rounded-2xl bg-[#0c2238] px-5 py-6 text-white sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Staffing board</h1>
            <Link href="#add-staffing-need" className="rounded-lg bg-white px-3 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-100">Add staffing need</Link>
          </div>
          <p className="mt-2 max-w-2xl text-sm text-slate-200 sm:text-base">Plan coverage with fictional hospitals and nurses in the Los Angeles area. Assignments here are for practice.</p>
          <dl className="mt-5 grid grid-cols-3 gap-2 sm:gap-4">
            {[
              { label: "Slots needed", count: counts.open + counts.filled },
              { label: "Open", count: counts.open },
              { label: "Filled", count: counts.filled },
            ].map(({ label, count }) => (
              <div key={label} className="rounded-lg border border-white/25 p-3 sm:p-4">
                <dt className="text-sm text-slate-200">{label}</dt>
                <dd className="mt-1 text-2xl font-semibold tabular-nums">{count}</dd>
              </div>
            ))}
          </dl>
        </div>

        <section id="coverage" className="mt-8 scroll-mt-4" aria-labelledby="coverage-title">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="coverage-title" className="text-2xl font-semibold tracking-tight">Shift coverage</h2>
            <nav aria-label="Slot status" className="flex flex-wrap gap-2">
              {filters.map(({ value, label }) => (
                <Link href={`/admin?view=${value}#coverage`} key={value} aria-current={view === value ? "page" : undefined}
                  className={`rounded-full border border-slate-300 px-3 py-2 text-sm font-medium ${view === value ? "bg-slate-900 text-white" : "bg-white text-slate-700 hover:bg-slate-100"}`}>
                  {label}
                </Link>
              ))}
            </nav>
          </div>
          {notice && <p className="mt-3 rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm" role="status">{notice}</p>}
          {!visible.length && <p className="mt-4 rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-700">{view === "all" ? "No staffing needs yet. Add one below." : `No ${view} slots.`}</p>}
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            {visible.map((need) => {
              const facility = facilities[need.facilityKey as keyof typeof facilities];
              const filled = need.slots.filter((slot) => slot.nurseKey).length;
              const candidates = Object.entries(roster).filter(([key]) => canCover(key, need.specialty));
              return (
                <article key={need.id} aria-labelledby={`need-${need.id}`} className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
                  <p className="text-sm font-semibold text-[#9b1017]">{need.specialty} · {facility?.city ?? "Los Angeles area"}</p>
                  <h3 id={`need-${need.id}`} className="mt-1 text-lg font-semibold">{facility?.name ?? "Sample hospital"}</h3>
                  <ShiftTime start={need.startTime} end={need.endTime} />
                  <p className="mt-2 text-sm font-medium text-slate-600">{filled} filled · {need.slots.length - filled} open · {need.slots.length} needed</p>
                  <ul className="mt-3 divide-y divide-slate-200 border-t border-slate-200">
                    {need.visibleSlots.map((slot) => (
                      <li key={slot.id} className="py-3">
                        <p className="text-sm font-semibold">Slot {slot.position} · <span className={slot.nurseKey ? "text-emerald-800" : "text-amber-900"}>{slot.nurseKey ? "Filled" : "Open"}</span></p>
                        {slot.nurseKey ? (
                          <form action={reopenStaffingSlot} className="mt-1 flex flex-wrap items-center justify-between gap-2">
                            <input type="hidden" name="slotId" value={slot.id} />
                            <input type="hidden" name="nurseKey" value={slot.nurseKey} />
                            <span className="text-sm text-slate-700">{roster[slot.nurseKey]?.name ?? "Assigned nurse"}</span>
                            <button className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-100">Reopen slot</button>
                          </form>
                        ) : candidates.length ? (
                          <form action={fillStaffingSlot} className="mt-1 flex flex-wrap items-end gap-2">
                            <input type="hidden" name="slotId" value={slot.id} />
                            <label className="min-w-0 flex-1 text-sm">
                              Assign a sample nurse
                              <select className={input} name="nurseKey" defaultValue="" required>
                                <option value="" disabled>Choose a nurse</option>
                                {candidates.map(([key, nurse]) => <option key={key} value={key}>{nurse.name}</option>)}
                              </select>
                            </label>
                            <button className={actionButton}>Fill slot</button>
                          </form>
                        ) : <p className="mt-1 text-sm text-slate-600">No sample nurse has this specialty.</p>}
                      </li>
                    ))}
                  </ul>
                </article>
              );
            })}
          </div>
        </section>
        <AddNeed />
      </div>
    </DashboardShell>
  );
}
