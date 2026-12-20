import {CredentialBadges} from "@/app/credential-badges";
import { dateOnly, shift, type Nurse } from "@/lib/agency";
import { specialties } from "@/lib/skills";
import { daysLeft, checklist } from "@/lib/credential-tracker";
import Link from "next/link";
import { staffUpdate } from "../agency-actions";
import { button, input, line, RoleFields, StaffSpecialties, small, subtle } from "../portal-ui";
import { ProfileDialog } from "./profile-dialog";

export function work(n: Nurse, now: Date) {
  const items = checklist(n, now).rows.filter(r=>r.tone!=="green");
  return [...items.map(r=>r.name+" · "+r.label+(r.record?" · "+dateOnly(r.record.expirationDate):r.check?.expires?" · "+dateOnly(r.check.expires):"")),
    ...n.assessments.filter(a=>!a.approvedAt||a.expires&&daysLeft(a.expires,now)<=60).map(a=>specialties[a.specialty]+" · "+(!a.submittedAt?"Skills incomplete":!a.approvedAt?"Skills review needed":"Renew skills · "+dateOnly(a.expires!))),
    ...n.agencyTasks.map(t => t.title + " · " + dateOnly(t.dueAt))];
}

export function StaffTools({n,demo,profile=false}:{n:Nurse;demo:boolean;profile?:boolean}) {
  const fields = <>{profile && <input type="hidden" name="profile" value="1"/>}<input type="hidden" name="worker" value={n.id} /><input type="hidden" name="mode" value={demo ? "demo" : "live"} /></>;
  return <div className="space-y-5 text-sm">
      <section><h3 className="font-bold">Open tasks</h3>
        {n.agencyTasks.map(t => <form key={t.id} action={staffUpdate} className={line + " my-2"}>{fields}
          <input type="hidden" name="task" value={t.id} /><p>{t.title} · {dateOnly(t.dueAt)}</p>
          <label>Change deadline<input type="date" className={input} name="due" defaultValue={t.dueAt.toISOString().slice(0,10)} required/></label>
          <button className={subtle} name="action" value="reschedule">Update deadline</button>
          <button formNoValidate name="action" value="done" className={subtle}>Mark complete</button>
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
          <StaffSpecialties selected={n.specialties} />
          <button name="action" value="profile" className={button}>Save profile</button>
        </form>
      </details>
  </div>;
}

export function Employee({ n, demo }: { n: Nurse; demo: boolean }) {
  const name = n.firstName + " " + n.lastName + ", " + n.nurseType;
  const summary = [n.specialties.join(" / "), "Units · " + (n.serviceUnits.join(", ") || "Unlisted"), n.phone || "No phone on file",
    ...n.availability.slice(0,2).map(shift), ...(n.availability.length>2?[String(n.availability.length-2)+" more saved"]:[]), ...(!n.availability.length ? ["No saved availability"] : [])].join("\n");
  return <ProfileDialog name={name} hint={summary}>
    <div className="space-y-5 text-sm font-normal">
      <p className={small + " whitespace-pre-line break-words"}>{n.email || n.badgeNumber}{"\n"}{summary}</p>
      {n.availability.length>2 && <details><summary className={subtle}>All saved hours ({n.availability.length})</summary>
        <div className="mt-2 max-h-48 space-y-2 overflow-y-auto rounded-xl bg-slate-50 p-3 tabular-nums">{n.availability.map(a=><p key={a.id}>{shift(a)}</p>)}</div>
      </details>}
      <Link className={button+" inline-block"} href={"/admin/staff/"+n.id}>Open full profile →</Link>
      <section><h3 className="mb-2 font-bold">Credentials</h3>
        {checklist(n,new Date()).rows.filter(r=>!r.check).map(({record:c, name, tone,label}) =>
          <div key={c?.id ?? name} className={line+" border-t border-slate-100 py-2"}>
            <span>{name} {c && "· "+dateOnly(c.expirationDate)}</span>
            <CredentialBadges tone={tone} label={label} verified={c?.reviewStatus==="verified"}/>
            {c?.fileName && <a className={subtle} target="_blank" rel="noreferrer" href={"/api/credentials/"+c.id+"/file"}>Open file</a>}
          </div>)}
      </section>
      <StaffTools n={n} demo={demo}/>
    </div>
  </ProfileDialog>;
}
