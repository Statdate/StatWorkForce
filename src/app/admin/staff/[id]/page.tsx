import {Deadlines} from "../deadlines";
import {deadlineList,deadlineSelect,dueLabel,dueStyle} from "@/lib/staff-deadlines";
import {CredentialBadges} from "@/app/credential-badges";
import { SkillButton } from "../skill-button";
import { specialties } from "@/lib/skills";
import { categories,catalog,license,isDeclination } from "@/lib/check-catalog";
import { StaffDocuments } from "../staff-documents";
import { CheckForm, Reminder, RequestList } from "../check-controls";
import { AvailabilityPlanner } from "../../../worker/availability/planner";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAgencyAdmin } from "@/lib/dal";
import { dateOnly, localDate, rosterSelect, shift, team } from "@/lib/agency";
import { prisma } from "@/lib/prisma";
import { choices, checklist, requiredFor, tones } from "@/lib/credential-tracker";
import { AgencyShell } from "../../agency-shell";
import { StaffTools } from "../../employee";
import { staffUpdate } from "../../../agency-actions";
import { button, card, input, line, small, subtle, type PageProps } from "../../../portal-ui";

export default async function Profile({params,searchParams}:PageProps & {params:Promise<{id:string}>}) {
  const user=await requireAgencyAdmin();
  const {id}=await params, {notice}=await searchParams;
  const demo=false, now=new Date(), base=rosterSelect(now);
  const n=await prisma.user.findFirst({where:{...team(demo),id},select:{
    ...base,deadlines:deadlineSelect,staffDocuments:{where:{removedAt:null},select:{id:true,label:true,uploadedAt:true},orderBy:{uploadedAt:"desc"}},checklistMail:{where:{window:"manual:"+localDate(now),accepted:{not:null}},select:{item:true}},responses:{...base.responses,select:{acceptedAt:true,request:{select:{id:true,startsAt:true,endsAt:true,unit:true,client:{select:{facilityName:true}}}}}}
  }});
  if(!n) notFound();
  const {rows,totals}=checklist(n,now), required=requiredFor(n);
  const deadlines=deadlineList(rows,n.assessments,n.deadlines);
  const today=localDate(now);
  const requests=rows.filter(r=>r.tone!=="green"&&!(r.tone==="yellow"&&r.record?.reviewStatus==="pending")&&!r.check?.signedAt)
    .map(r=>({id:r.check?.id??r.record?.id??r.key,name:r.name,category:categories[r.category]}));
  const facilities=await prisma.agencyHospital.findMany({where:{archivedAt:null,isDemo:demo},select:{id:true,facilityName:true,clearanceKeys:true},orderBy:{facilityName:"asc"}});
  const checksSent=demo?[]:await prisma.checklistMail.findMany({
    where:{workerId:id},select:{item:true,window:true,accepted:true,attempted:true,attempts:true},orderBy:{attempted:"desc"},take:20,
  });
  const history=demo?[]:await prisma.credentialReminder.findMany({
    where:{credential:{userId:id,deletedAt:null}},orderBy:{retryAt:"desc"},take:20,
    select:{id:true,credentialId:true,audience:true,acceptedAt:true,attempts:true,expires:true,retryAt:true},
  });
  return <AgencyShell name={user.firstName} current="/admin/staff">
    <Link href={"/admin/staff"} className="text-sm font-semibold text-teal-800">← Agency staff</Link>
    <header className="my-5 rounded-2xl bg-[#12293e] p-6 text-white [overflow-wrap:anywhere]">
      <p className="text-xs font-bold uppercase tracking-widest text-teal-200">{"Staff record"} · {n.badgeNumber}</p>
      <h1 className="mt-2 text-2xl font-bold">{n.firstName} {n.lastName}, {n.nurseType}</h1>
      <p>{n.specialties.join(" / ")} · Units {n.serviceUnits.join(", ")||"unlisted"}</p>
      <p className="mt-3 text-sm text-slate-200">{n.email||"No email on file"} · {n.phone||"No phone on file"}</p>
    </header>
    {notice && <p role="status" className="mb-4 rounded-lg bg-teal-50 p-3">{notice}</p>}
    <Link href={"/admin/staff/"+id+"/training"} className={button+" mb-4 inline-block"}>Learning &amp; training →</Link>
    <Deadlines worker={id} items={deadlines.items} today={today}/>
    <details className="mb-3 rounded-xl border border-slate-200 bg-white p-4">
      <summary className="cursor-pointer font-bold">Skills &amp; competencies · {n.assessments.length} assigned</summary>
      <div className={line+" my-3"}>
        <p className={small}>{n.email?"Assigning emails "+n.email:"Portal only · No email linked"}</p>
        <Link className={subtle} href={"/admin/staff/"+id+"/skills"}>Review assessments &amp; reports →</Link>
        <Link className={subtle} href="/admin/staff/skills-catalog">Browse checklist catalog →</Link>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
      {Object.entries(specialties).map(([code,title])=>{
        const a=n.assessments.find(r=>r.specialty===code);
        const due=a&&!a.submittedAt&&deadlines.skillDate(a.id);
        const mail=checksSent.find(m=>m.item===a?.id&&m.window.startsWith("skills:staff:"));
        return <div key={code} className={line+" rounded-lg border border-slate-200 p-3 text-sm"}>
          <div><strong>{title}</strong> {due&&<span className={dueStyle(due,today)}>{dueLabel(due,today)}</span>}
            {a&&!a.submittedAt&&!demo&&<p className="text-xs text-slate-600">{!n.email?"Portal only":mail?.accepted?"Email accepted · "+localDate(mail.accepted):mail?"Email unconfirmed":"No delivery recorded"}</p>}
          </div>
          {a?<Link className={subtle} href={"/admin/staff/"+id+"/skills"+"#"+code}>{a.approvedAt?"Approved":a.submittedAt?"Review":"In progress"}</Link>:
            <SkillButton workerId={id} demo={demo} code={code} action="assign" label={"Assign "+code}/>}
        </div>;
      })}
      </div>
      <p className={small+" mt-3"}>Annual self-assessment · Record exams, observed skills and mandatory education separately under Competency and training.</p>
    </details>
    <details className="mb-5 rounded-xl border border-teal-200 bg-teal-50 p-4">
      <summary className="cursor-pointer font-bold text-teal-950">Manage availability · {n.availability.length} upcoming</summary>
      <p className="my-3 text-sm">Saving hours for {n.firstName} {n.lastName} · Pacific time. To change a saved window, remove it and add the new hours.</p>
      <AvailabilityPlanner key={id} target={{id,demo}} saved={n.availability.map(({id,startsAt,endsAt})=>({id,startsAt,endsAt}))} now={now}/>
    </details>
    <div className="grid items-start gap-5 xl:grid-cols-[1.5fr_1fr]">
      <section className={card+" min-w-0 [overflow-wrap:anywhere]"}>
        <h2 className="text-xl font-bold">Credential checklist</h2>
        <div className="my-3 flex flex-wrap gap-2 text-xs font-semibold">
          <span className={tones.red+" rounded-lg p-2"}>{totals.red} need action</span>
          <span className={tones.yellow+" rounded-lg p-2"}>{totals.yellow} due soon or pending</span>
          <span className={tones.green+" rounded-lg p-2"}>{rows.filter(r=>r.tone==="green"||r.tone==="yellow"&&r.record?.reviewStatus==="verified").length} verified</span>
        </div>
        <p className={small}>Verify active California RN licenses at the primary source. License uploads are optional. Changes require a new review.</p>

        <details className="my-3 rounded-lg border border-slate-200 p-3 text-sm">
          <summary className="cursor-pointer font-semibold text-teal-900">Standard onboarding checklist</summary>
          <CheckForm worker={id} demo={demo}>
            <p>Add missing role credentials, health records, screening and training checks. Existing reviews, uploads and previously removed agency checks stay unchanged.</p>
            <p>Review vaccine records and titer requirements for the assignment. Remove inapplicable checks and assign declinations separately.</p>
            <button className={button} name="action" value="onboarding">Add missing onboarding requirements</button>
          </CheckForm>
        </details>
        <StaffDocuments key={id} worker={id} name={n.firstName+" "+n.lastName}
          records={n.credentials.map(c=>({id:c.id,type:c.type,customName:c.customName,expiration:c.expirationDate.toISOString().slice(0,10),
            issuer:c.issuingBody??"",number:c.credentialNumber??"",version:c.updatedAt.toISOString(),hasFile:!!c.fileName}))}
          checks={rows.flatMap(r=>r.check?[{id:r.check.id,name:r.name}]:[])}
          files={n.staffDocuments.map(f=>({id:f.id,label:f.label,date:localDate(f.uploadedAt)}))}/>
        {!demo&&!n.email&&<p className="mt-2 text-sm text-amber-900">Use Switch badge login to email in Agency staff to enable reminders.</p>}
        {n.email&&<RequestList worker={id} email={n.email} items={requests.filter(r=>!n.checklistMail.some(m=>m.item===r.id))}/>}
        {categories.map((title,index)=>{
          const list=rows.filter(r=>r.category===index);
          const count=list.filter(r=>r.tone!=="green").length;
          return <details key={title} open={index===0} className="mt-3 rounded-xl border border-slate-200 px-4 py-3">
            <summary className="cursor-pointer font-semibold marker:text-teal-700">{title}
              <span className={"ml-2 inline-block rounded-full px-2 py-1 text-xs "+(!list.length?"bg-slate-100":list.some(r=>r.tone==="red")?tones.red:count?tones.yellow:tones.green)}>
                {!list.length?"Not assigned":count?count+" due or pending":list.length+" current"}
              </span>
            </summary>
            {list.map(row=>{
              const {name,record:c,tone,label,check,key}=row;
              const due=deadlines.rowItem(row)?.due;
              const item=check?.id??c?.id??key;
              const waiting=isDeclination(key)&&!check?.signedAt;
              return <article key={item} className="border-t border-slate-100 first-of-type:mt-3">
                {due&&<span className={dueStyle(due,today)}>{dueLabel(due,today)}</span>}
                {check?<details name={"requirement-"+index} className="group py-1">
                  <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-lg px-1 hover:bg-slate-50">
                    <strong className="text-sm">{name}</strong>
                    <span className="flex shrink-0 items-center gap-1 text-xs"><span className={tones[tone]+" rounded-md px-2 py-1"}>{waiting?"To sign":check.signedAt&&!check.completedOn?"Signed":label}</span><span className="text-teal-800 group-open:rotate-90">›</span></span>
                  </summary>
                <p className={small}>{check.completedOn?"Completed "+dateOnly(check.completedOn):waiting?"Awaiting employee signature":"Agency review needed"}{check.expires&&" · Renew by "+dateOnly(check.expires)}</p>
                  {isDeclination(key)&&<a className={subtle} href={"/declinations/"+check.id}>{check.signedAt?"Review signed form":"Preview form & history"}</a>}
                  <div className="mb-3">
                    <CheckForm worker={id} demo={demo} key={check.updatedAt.toISOString()}>
                      <input type="hidden" name="id" value={check.id}/><input type="hidden" name="version" value={check.updatedAt.toISOString()}/>
                      {["KNOWLEDGE","MEDICATION","ANNUAL","MANDATORY"].includes(key)&&<p>Leave renewal blank to use one year from completion.</p>}
                      <div hidden={waiting} className={waiting?"hidden":"flex flex-wrap gap-3"}>
                        <label>Completed on<input type="date" className={input} name="date" required disabled={waiting} min={check.signedAt?localDate(check.signedAt):undefined} max={localDate(now)} defaultValue={check.completedOn?.toISOString().slice(0,10)??localDate(now)}/></label>
                        <label>Renew by (optional)<input type="date" className={input} name="renew" defaultValue={check.expires?.toISOString().slice(0,10)}/></label>
                      </div>
                      <div className={line}>
                        {!waiting&&<button className={button} name="action" value="complete">{check.completedOn?"Save dates":"Verify completion"}</button>}
                        {(check.completedOn||check.signedAt)&&<button formNoValidate className={subtle} name="action" value="reset">{check.signedAt?"Request new signature":"Mark missing"}</button>}
                        <button formNoValidate className="text-red-800" name="action" value="remove">Remove requirement</button>
                      </div>
                    </CheckForm>
                    {requests.some(r=>r.id===item)&&n.email&&<Reminder worker={id} item={item} sent={n.checklistMail.some(m=>m.item===item)}/>}
                  </div></details>:<>
                <div className={line}><strong className="text-sm">{name}</strong><CredentialBadges tone={tone} label={label} verified={c?.reviewStatus==="verified"}/></div>
                {c?<><div className={line+" mt-1 text-sm"}>Expiration · {dateOnly(c.expirationDate)}
                    {c.fileName&&<a target="_blank" rel="noreferrer" download={c.fileMimeType?.startsWith("image/hei")?c.fileName:undefined} href={"/api/credentials/"+c.id+"/file"} className={subtle}>{c.fileMimeType?.startsWith("image/hei")?"Download HEIC":"Open file"}</a>}</div>
                    <details className={small+" mt-2"}><summary className="cursor-pointer">{c.reviewStatus==="verified"?(license(key)?"Edit expiration & verify":"Review details"):"Review & verify"}</summary>
                      <p>{c.reviewedAt?"Last review · "+dateOnly(c.reviewedAt):"Awaiting verification"}</p>
                      <CheckForm worker={id} demo={demo} key={c.updatedAt.toISOString()}>
                        <input type="hidden" name="id" value={c.id}/><input type="hidden" name="version" value={c.updatedAt.toISOString()}/>
                        {license(key)&&<label className="block font-semibold">License expiration date
                          <input className={input} type="date" name="expirationDate" required min={localDate(now)} defaultValue={c.expirationDate.toISOString().slice(0,10)}/>
                        </label>}
                        {license(key)&&<label className="block"><input type="checkbox" name="source" value="yes"/> I verified the active California license and expiration at the primary source.</label>}
                        <div className={line}>
                          <button name="action" value="verify" className={button}>{license(key)&&c.reviewStatus==="verified"?"Save date & verify":"Mark verified"}</button>
                          <button formNoValidate className={subtle} name="action" value="correction">Needs correction</button>
                          {c.reviewStatus!=="pending"&&<button formNoValidate className={subtle} name="action" value="pending">Reset review</button>}
                        </div>
                      </CheckForm>
                      <p>Issuer · {c.issuingBody||"Unlisted"}</p><p>Number · {c.credentialNumber||"Unlisted"}</p>
                      {c.issueDate&&<p>Issued · {dateOnly(c.issueDate)}</p>}{c.fileUploadedAt&&<p>Uploaded · {dateOnly(c.fileUploadedAt)}</p>}
                    </details></>:<p className={small}>Awaiting staff submission</p>}
                {requests.some(r=>r.id===item)&&n.email&&<Reminder worker={id} item={item} sent={n.checklistMail.some(m=>m.item===item)}/>}
                </>}
              </article>;
            })}
            {index===4&&<details className="mt-3 rounded-lg bg-teal-50 p-3 text-sm">
              <summary className="cursor-pointer font-semibold text-teal-900">Apply hospital requirements</summary>
              <CheckForm worker={id} demo={demo}>
                <label className="block">Hospital<select required name="facility" className={input} defaultValue="">
                  <option value="">Choose a hospital</option>{facilities.map(f=><option key={f.id} value={f.id}>{f.facilityName} · {f.clearanceKeys.length} requirements</option>)}</select></label>
                <p>Adds the current Hospital CRM requirements and a clearance review. Existing checks stay in place. Professional requirements become a custom checklist when added.</p>
                <button name="action" value="facility" className={button}>Apply requirements</button>
              </CheckForm>
            </details>}
            {index===0&&<details className="rounded-xl bg-slate-50 p-4 text-sm" key={n.credentialChecklist.join(",")}>
          <summary className="cursor-pointer font-semibold">Edit requirements · {n.credentialChecklist.includes("AUTO")?"Role defaults":"Custom"}</summary>
          <form action={staffUpdate} className="mt-3 space-y-3">
            <input type="hidden" name="worker" value={id}/><input type="hidden" name="mode" value={demo?"demo":"live"}/><input type="hidden" name="profile" value="1"/>
            <p>Staff see missing requirements in My credentials. Unchecking an item keeps existing records.</p>
            <div className="grid gap-3 sm:grid-cols-2">{choices.map(([key,label])=><label key={key}><input type="checkbox" name="required" value={key} defaultChecked={required.includes(key)}/> {label}</label>)}</div>
            <div className={line}><button className={button} name="action" value="requirements">Save requirements</button><button className={subtle} name="action" value="defaults">Use role defaults</button></div>
          </form>
        </details>}
            <details className="mt-3 rounded-lg bg-slate-50 p-3 text-sm">
              <summary className="cursor-pointer font-semibold text-teal-900">Assign checks</summary>
              <CheckForm worker={id} demo={demo}>
                <input type="hidden" name="category" value={index}/>
                <p className={small}>{index===1?"Assign a declination only if the employee declines a free vaccine offer. They must sign in My credentials. Check facility requirements before verifying.":"Choose applicable items. Keep supporting records in the appropriate secure system."}</p>
                {index>0&&<label className="block">Hospital<select required={index===4} name="facility" className={input} defaultValue="">
                  <option value="">{index===4?"Choose a hospital":"Agency-wide"}</option>{facilities.map(f=><option key={f.id} value={f.id}>{f.facilityName}</option>)}</select></label>}
                <div className="max-h-64 space-y-2 overflow-y-auto rounded-lg bg-white p-2">
                {Object.entries(catalog[index]).map(([key,label])=>{
                  const assigned=index===0&&list.some(r=>r.key===key);
                  return <div key={key}><label className="flex items-center gap-2">
                    <input className="size-4 shrink-0 accent-teal-800" type="checkbox" name="check" value={key} disabled={assigned} defaultChecked={assigned}/>
                    {label}{assigned?" · Assigned":""}</label>
                    {key==="SKILLS"&&<select aria-label="Skills specialty" name="specialty" className={input}>{n.specialties.map(s=><option key={s}>{s}</option>)}</select>}
                    {key==="UNIT"&&<input aria-label="Unit name" className={input} name="unit" placeholder="Unit name" maxLength={80}/>}
                  </div>;
                })}
                </div>
                <button name="action" value="assign" className={button}>Add selected checks</button>
              </CheckForm>
            </details>
          </details>;
        })}
      </section>
      <aside className="min-w-0 space-y-4 [overflow-wrap:anywhere]">
        <section className={card}><StaffTools n={n} demo={demo} profile/></section>
        <section className={card+" space-y-2 text-sm"}><h2 className="font-bold">Upcoming matches ({n.responses.length})</h2>
          {n.responses.map(({request:r})=><p key={r.id}>{r.client.facilityName} · {r.unit}<br/>{shift(r)}</p>)}
          <h2 className="font-bold">Availability ({n.availability.length})</h2>
          <div className="max-h-56 overflow-auto">{n.availability.map(a=><p key={a.id}>{shift(a)}</p>)}</div>
        </section>
        <details className={card+" text-sm"}><summary className="cursor-pointer font-bold">Recent email reminders</summary>
          {checksSent.map(m=>{
            const item=rows.find(r=>(r.record?.id??r.check?.id??r.key)===m.item);
            return <p className="mt-2 border-t pt-2" key={m.window+m.item}>{m.window.includes("admin:")?"Admin":m.window.startsWith("manual:")?"Manual · Staff":"Staff"} · {item?.name??(m.window.startsWith("skills:")?"Skills assessment":"Previous checklist item")}<br/>{m.accepted?"Accepted by Gmail":m.attempts>=3?"Delivery unconfirmed":"Pending"} · {localDate(m.accepted??m.attempted)}</p>;
          })}
          {!history.length&&!checksSent.length&&<p>{"No reminders recorded."}</p>}
          {history.map(h=><p key={h.id} className="mt-2 border-t pt-2">{h.audience==="worker"?"Staff":"Admin"} · {rows.find(r=>r.record?.id===h.credentialId)?.name} · {dateOnly(h.expires)}<br/>{h.acceptedAt?"Accepted by Gmail · "+dateOnly(h.acceptedAt):h.attempts>=3&&h.retryAt<now?"Delivery failed":"Pending"}</p>)}
        </details>
      </aside>
    </div>
  </AgencyShell>;
}
