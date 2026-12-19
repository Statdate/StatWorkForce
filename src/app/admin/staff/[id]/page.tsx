import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAgencyAdmin } from "@/lib/dal";
import { dateOnly, rosterSelect, shift, team } from "@/lib/agency";
import { prisma } from "@/lib/prisma";
import { choices, checklist, requiredFor, tones } from "@/lib/credential-tracker";
import { AgencyShell } from "../../agency-shell";
import { StaffTools } from "../../employee";
import { staffUpdate } from "../../../agency-actions";
import { button, card, line, small, subtle, type PageProps } from "../../../portal-ui";

export default async function Profile({params,searchParams}:PageProps & {params:Promise<{id:string}>}) {
  const user=await requireAgencyAdmin();
  const {id}=await params, {mode,notice}=await searchParams;
  const demo=mode==="demo", now=new Date(), base=rosterSelect(now);
  const n=await prisma.user.findFirst({where:{...team(demo),id},select:{
    ...base,responses:{...base.responses,select:{request:{select:{id:true,startsAt:true,endsAt:true,unit:true,client:{select:{facilityName:true}}}}}}
  }});
  if(!n) notFound();
  const {rows,totals}=checklist(n,now), required=requiredFor(n);
  const history=demo?[]:await prisma.credentialReminder.findMany({
    where:{credential:{userId:id,deletedAt:null}},orderBy:{retryAt:"desc"},take:20,
    select:{id:true,credentialId:true,audience:true,acceptedAt:true,attempts:true,expires:true,retryAt:true},
  });
  return <AgencyShell name={user.firstName} current="/admin/staff" demo={demo}>
    <Link href={"/admin/staff"+(demo?"?mode=demo":"")} className="text-sm font-semibold text-teal-800">← Agency staff</Link>
    <header className="my-5 rounded-2xl bg-[#12293e] p-6 text-white [overflow-wrap:anywhere]">
      <p className="text-xs font-bold uppercase tracking-widest text-teal-200">{demo?"Demo · Emails disabled":"Staff record"} · {n.badgeNumber}</p>
      <h1 className="mt-2 text-2xl font-bold">{n.firstName} {n.lastName}, {n.nurseType}</h1>
      <p>{n.specialties.join(" / ")} · Units {n.serviceUnits.join(", ")||"unlisted"}</p>
      <p className="mt-3 text-sm text-slate-200">{n.email||"No email on file"} · {n.phone||"No phone on file"}</p>
    </header>
    {notice && <p role="status" className="mb-4 rounded-lg bg-teal-50 p-3">{notice}</p>}
    <div className="grid items-start gap-5 xl:grid-cols-[1.5fr_1fr]">
      <section className={card+" min-w-0 [overflow-wrap:anywhere]"}>
        <h2 className="text-xl font-bold">Credential checklist</h2>
        <div className="my-3 flex flex-wrap gap-2 text-xs font-semibold">
          <span className={tones.red+" rounded-lg p-2"}>{totals.red} missing or expired</span>
          <span className={tones.yellow+" rounded-lg p-2"}>{totals.yellow} due within 60 days</span>
          <span className={tones.green+" rounded-lg p-2"}>{totals.green} current</span>
        </div>
        <p className={small}>Status reflects uploaded files and dates. Verify credentials separately.</p>
        {rows.map(({name,record:c,tone,label})=><article key={c?.id??name} className="my-3 border-t border-slate-200 pt-3">
          <div className={line}><strong>{name}</strong><span className={tones[tone]+" rounded-lg px-3 py-1 text-xs font-bold"}>{label}</span></div>
          {c?<><div className={line+" mt-1 text-sm"}>Expiration · {dateOnly(c.expirationDate)}
            {c.fileName&&<a target="_blank" rel="noreferrer" href={"/api/credentials/"+c.id+"/file"} className={subtle}>Open file</a>}</div>
            <details className={small+" mt-2"}><summary className="cursor-pointer">Record details</summary>
              <p>Issuer · {c.issuingBody||"Unlisted"}</p><p>Number · {c.credentialNumber||"Unlisted"}</p>
              {c.issueDate&&<p>Issued · {dateOnly(c.issueDate)}</p>}{c.fileUploadedAt&&<p>Uploaded · {dateOnly(c.fileUploadedAt)}</p>}
            </details></>:<p className={small}>Awaiting staff submission</p>}
        </article>)}
        {!rows.length&&<p className="my-4">No requirements or uploads yet.</p>}
        <details className="rounded-xl bg-slate-50 p-4 text-sm" key={n.credentialChecklist.join(",")}>
          <summary className="cursor-pointer font-semibold">Edit requirements · {n.credentialChecklist.includes("AUTO")?"Role defaults":"Custom"}</summary>
          <form action={staffUpdate} className="mt-3 space-y-3">
            <input type="hidden" name="worker" value={id}/><input type="hidden" name="mode" value={demo?"demo":"live"}/><input type="hidden" name="profile" value="1"/>
            <p>Staff see missing requirements in My credentials. Unchecking an item keeps existing records.</p>
            <div className="grid gap-3 sm:grid-cols-2">{choices.map(([key,label])=><label key={key}><input type="checkbox" name="required" value={key} defaultChecked={required.includes(key)}/> {label}</label>)}</div>
            <div className={line}><button className={button} name="action" value="requirements">Save requirements</button><button className={subtle} name="action" value="defaults">Use role defaults</button></div>
          </form>
        </details>
      </section>
      <aside className="min-w-0 space-y-4 [overflow-wrap:anywhere]">
        <section className={card}><StaffTools n={n} demo={demo} profile/></section>
        <section className={card+" space-y-2 text-sm"}><h2 className="font-bold">Upcoming matches ({n.responses.length})</h2>
          {n.responses.map(({request:r})=><p key={r.id}>{r.client.facilityName} · {r.unit}<br/>{shift(r)}</p>)}
          <h2 className="font-bold">Availability ({n.availability.length})</h2>
          <div className="max-h-56 overflow-auto">{n.availability.map(a=><p key={a.id}>{shift(a)}</p>)}</div>
        </section>
        <details className={card+" text-sm"}><summary className="cursor-pointer font-bold">Recent email reminders</summary>
          {!history.length&&<p>{demo?"Demo emails are disabled.":"No reminders recorded."}</p>}
          {history.map(h=><p key={h.id} className="mt-2 border-t pt-2">{h.audience==="worker"?"Staff":"Admin"} · {rows.find(r=>r.record?.id===h.credentialId)?.name} · {dateOnly(h.expires)}<br/>{h.acceptedAt?"Accepted by Gmail · "+dateOnly(h.acceptedAt):h.attempts>=3&&h.retryAt<now?"Delivery failed":"Pending"}</p>)}
        </details>
      </aside>
    </div>
  </AgencyShell>;
}
