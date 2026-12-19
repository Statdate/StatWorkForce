import { clock } from "@/lib/shift-time";
import { ShiftHours } from "@/components/shift-hours";
import Link from "next/link";
import { localDate, nurseTypes, services, shift } from "@/lib/agency";
import type { AgencyRequest } from "@/generated/prisma/client";

export const card = "min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_3px_12px_#12374b06] sm:p-5";
export const input = "mt-1 block w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-normal text-slate-900 focus:border-teal-700";
export const button = "cursor-pointer rounded-lg bg-[#8b1020] px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-900 disabled:opacity-50";
export const subtle = "cursor-pointer text-sm font-semibold text-teal-800 underline underline-offset-4";
export const heading = "text-xl font-bold tracking-tight";
export const small = "text-sm font-medium leading-6 text-slate-600";
export const line = "flex flex-wrap items-center justify-between gap-3";
export const pill = "inline-flex rounded-full bg-teal-50 px-3 py-1 text-xs font-bold text-teal-900";
export type Query = { mode?: string; notice?: string; tab?: string; client?: string; q?: string; edit?: string };
export type PageProps = { searchParams: Promise<Query> };

export function Intro({ title, subtitle, demo, path, notice }: { title: string; subtitle: string; demo: boolean; path?: string; notice?: string }) {
  return <div className="mb-6 space-y-3">
    <div className={line}><div><h1 className="text-[1.75rem] font-bold leading-tight tracking-tight sm:text-3xl">{title}</h1>
      <p className={small + " mt-1"}>{subtitle}</p></div>
      {path && <div className="flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-white p-1 text-sm font-semibold">
        {["Live", "Demo"].map((label,i) => <Link key={label} href={path + (i ? (path.includes("?") ? "&mode=demo" : "?mode=demo") : "")} className={"rounded-lg px-4 py-2 " + (demo === !!i ? "bg-slate-900 text-white" : "text-slate-600")}>{label}</Link>)}
      </div>}
    </div>
    {demo && <div className="rounded-xl bg-amber-100 px-4 py-3 text-sm text-amber-950"><b>Demo only</b> · Fictional activity. No hospital affiliation or actual shifts. Use sample information only. {path && <Link className={subtle} href="/admin/demo">Demo logins</Link>}</div>}
    {notice && <p role="status" className="rounded-lg bg-teal-50 px-4 py-3 text-sm font-medium text-teal-950">{notice}</p>}
  </div>;
}

export function Times({ slot }: { slot?: { startsAt: Date; endsAt: Date } }) {
  return <>
    <label className="col-span-2">Shift date<input className={input} type="date" name="date" defaultValue={slot && localDate(slot.startsAt)} min={localDate(new Date())} required /></label>
    <ShiftHours start={slot && clock(slot.startsAt)} end={slot && clock(slot.endsAt)} />
  </>;
}
export function StaffSpecialties({ selected=[] }: { selected?: string[] }) {
  return <fieldset className="col-span-full w-full min-w-0">
    <legend className="mb-2 font-semibold">Specialties <span className="font-normal text-slate-600">· Select all that apply</span></legend>
    <div className="flex flex-wrap gap-2">
      {services.map(s=><label key={s} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium hover:border-teal-600 has-checked:border-teal-600 has-checked:bg-teal-50 has-checked:text-teal-950 focus-within:ring-2 focus-within:ring-teal-700">
        <input className="size-4 accent-teal-800" name="specialty" type="checkbox" value={s} defaultChecked={selected.includes(s)} />{s}
      </label>)}
    </div>
  </fieldset>;
}

export function RoleFields({ role = "RN", specialty, single = true }: { role?: string; specialty?: string; single?: boolean }) {
  return <>
    <label>Staff type<select className={input} name="nurseType" defaultValue={role}>{nurseTypes.map(s => <option key={s}>{s}</option>)}</select></label>
    {single && <label>Specialty<select defaultValue={specialty} name="specialty" className={input}>{services.map(s => <option key={s}>{s}</option>)}</select></label>}
  </>;
}
export function ShiftInfo({ item }: { item: Pick<AgencyRequest,"startsAt"|"endsAt"|"quantity"|"specialty"|"nurseType"|"unit"|"weeks"|"weeklyHours"> }) {
  return <div className="space-y-1">
    <p className="text-base font-semibold">{item.quantity} × {item.specialty} {item.nurseType} <span className="font-normal text-slate-500">· {item.unit}</span></p>
    <p className="mt-2 inline-block rounded-lg bg-slate-50 px-2.5 py-1.5 text-sm font-semibold tabular-nums text-slate-700">{item.weeks ? "First shift · " : ""}{shift(item)}</p>
    {item.weeks && <p className={small}>{item.weeks} weeks · {item.weeklyHours} hours per week</p>}
  </div>;
}
export function StaffNav({active="assignments"}:{active?:"assignments"|"availability"|"credentials"|"skills"}) {
  return <nav aria-label="Staff navigation" className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 text-center text-xs font-semibold sm:inline-flex sm:gap-2 sm:text-sm">
    {([["assignments","/worker","Assignments"],["availability","/worker/availability","Availability"],["credentials","/worker/credentials","Credentials"],["skills","/worker/skills","Skills"]] as const).map(([id,href,name])=>
      <Link key={id} href={href} aria-current={active===id?"page":undefined} className="rounded-lg px-1 py-3 text-slate-600 hover:bg-white/60 aria-[current=page]:bg-white aria-[current=page]:text-[#881629] aria-[current=page]:shadow-sm sm:px-5">{name}</Link>)}
  </nav>;
}
