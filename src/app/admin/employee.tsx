import { dateOnly, day, localDate, services, shift, type Nurse } from "@/lib/agency";
import { credentialDisplayName } from "@/lib/credential-types";
import { staffUpdate } from "../agency-actions";
import { button, input, line, RoleFields, small, subtle } from "../portal-ui";
import { ProfileDialog } from "./profile-dialog";

export function work(n: Nurse, now: Date) {
  const by = localDate(new Date(now.getTime() + 60 * day));
  const today = localDate(now);
  const list = n.credentials.filter(c => c.expirationDate.toISOString().slice(0,10) <= by).map(c =>
    credentialDisplayName(c) + (c.expirationDate.toISOString().slice(0,10) < today ? " expired " : " due ") + dateOnly(c.expirationDate));
  if (n.nurseType === "RN" && !n.credentials.some(c => c.type === "RN_LICENSE")) list.unshift("RN license missing");
  for (const c of n.credentials) if (!c.fileName) list.push(credentialDisplayName(c) + " · Document missing");
  return [...list, ...n.agencyTasks.map(t => t.title + " · " + dateOnly(t.dueAt))];
}

export function Employee({ n, demo }: { n: Nurse; demo: boolean }) {
  const name = n.firstName + " " + n.lastName + ", " + n.nurseType;
  const summary = [n.specialties.join(" / "), "Units · " + (n.serviceUnits.join(", ") || "Unlisted"), n.phone || "No phone on file",
    ...n.availability.slice(0,2).map(shift), ...(n.availability.length>2?[String(n.availability.length-2)+" more saved"]:[]), ...(!n.availability.length ? ["No saved availability"] : [])].join("\n");
  const fields = <><input type="hidden" name="worker" value={n.id} /><input type="hidden" name="mode" value={demo ? "demo" : "live"} /></>;
  return <ProfileDialog name={name} hint={summary}>
    <div className="space-y-5 text-sm font-normal">
      <p className={small + " whitespace-pre-line break-words"}>{demo && "Demo · "}{n.email || n.badgeNumber}{"\n"}{summary}</p>
      {n.availability.length>2 && <details><summary className={subtle}>All saved hours ({n.availability.length})</summary>
        <div className="mt-2 max-h-48 space-y-2 overflow-y-auto rounded-xl bg-slate-50 p-3 tabular-nums">{n.availability.map(a=><p key={a.id}>{shift(a)}</p>)}</div>
      </details>}
      <section><h3 className="mb-2 font-bold">Credentials</h3>
        {!n.credentials.length && <p>Waiting for staff uploads.</p>}
        {n.credentials.map(c => <div key={c.id} className={line + " border-t border-slate-100 py-2"}>
          <div className="min-w-0 break-words"><b>{credentialDisplayName(c)}</b> · Expires {dateOnly(c.expirationDate)}<p className={small}>{[c.issuingBody,c.credentialNumber].filter(Boolean).join(" · ")}</p></div>
          {c.fileName ? <a className={subtle} target="_blank" rel="noreferrer" href={"/api/credentials/"+c.id+"/file"}>Open file</a> : <span className={small}>No file</span>}
        </div>)}
      </section>
      <section><h3 className="font-bold">Open tasks</h3>
        {n.agencyTasks.map(t => <form key={t.id} action={staffUpdate} className={line + " my-2"}>{fields}
          <input type="hidden" name="task" value={t.id} /><p>{t.title} · {dateOnly(t.dueAt)}</p>
          <button name="action" value="done" className={subtle}>Mark complete</button>
        </form>)}
        <form action={staffUpdate} className="mt-3 flex flex-wrap items-end gap-3">{fields}
          <label className="grow">Task for employee<input className={input} required name="title" maxLength={140} /></label>
          <label>Due<input className={input} required type="date" name="due" /></label>
          <button className={button} name="action" value="add">Add task</button>
        </form>
      </section>
      <details><summary className={subtle}>Edit staff profile</summary>
        <form action={staffUpdate} className="mt-3 space-y-3">{fields}
          <RoleFields role={n.nurseType} single={false} />
          <label className="block">Phone<input name="phone" maxLength={40} defaultValue={n.phone ?? ""} className={input} /></label>
          <label className="block">Units (comma separated)<input name="units" maxLength={200} defaultValue={n.serviceUnits.join(", ")} className={input} /></label>
          <fieldset className="flex flex-wrap gap-3"><legend className="mb-2 font-semibold">Specialties</legend>
            {services.map(s => <label key={s}><input name="specialty" type="checkbox" value={s} defaultChecked={n.specialties.includes(s)} /> {s}</label>)}
          </fieldset>
          <button name="action" value="profile" className={button}>Save profile</button>
        </form>
      </details>
    </div>
  </ProfileDialog>;
}
