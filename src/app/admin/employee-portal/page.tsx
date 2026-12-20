import {requireAgencyAdmin} from "@/lib/dal";
import {dateOnly,localDate,staffId,team} from "@/lib/agency";
import {prisma} from "@/lib/prisma";
import {PortalForm} from "@/components/employee-portal-form";
import {documentKinds,documentSelect,nextStatuses,requestSelect,statusLabels,usd} from "@/lib/employee-portal";
import {card,heading,input,Intro,small,subtle} from "@/app/portal-ui";
import {AgencyShell} from "../agency-shell";
const person={select:{firstName:true,lastName:true,email:true}} as const;
const label="block text-sm font-semibold text-slate-800";
export default async function EmployeePortal(){
  const admin=await requireAgencyAdmin();
  const [staff,requests,docs,referralCount,activatedCount]=await Promise.all([
    prisma.user.findMany({where:team(false),select:{id:true,firstName:true,lastName:true,email:true,portalPreferences:true},orderBy:[{lastName:"asc"},{firstName:"asc"}]}),
    prisma.employeePortalRequest.findMany({where:{worker:team(false)},select:{...requestSelect,worker:person},orderBy:{createdAt:"desc"},take:200}),
    prisma.employeePortalDocument.findMany({where:{worker:{hospitalId:staffId,accountType:"WORKER"}},select:{...documentSelect,archivedAt:true,worker:person},orderBy:{publishedAt:"desc"},take:200}),
    prisma.employeeReferral.count({where:{worker:team(false)}}),prisma.employeeReferral.count({where:{worker:team(false),activatedAt:{not:null}}}),
  ]);
  const pending=requests.filter(r=>["SUBMITTED","REVIEW","APPROVED"].includes(r.status)),closed=requests.filter(r=>!pending.includes(r));
  const requestsList=(items:typeof requests)=>items.map(r=><details key={r.id} className="rounded-lg border border-slate-200 bg-white p-3"><summary className="cursor-pointer">
    <span className="float-right rounded-full bg-slate-100 px-2 py-1 text-xs font-semibold">{statusLabels[r.status]??r.status}</span>
    <strong>{r.worker.firstName} {r.worker.lastName} · {r.subject}</strong><p className={small}>{r.kind==="SUPPORT"?"Support":"Expense"} · {r.category} · {dateOnly(r.createdAt)}{r.amountCents!==null?" · "+usd(r.amountCents):""}</p></summary>
    <div className="mt-3 space-y-3 border-t border-slate-200 pt-3"><p className="whitespace-pre-wrap text-sm">{r.details}</p>{r.worker.email&&<a className={subtle} href={"mailto:"+r.worker.email}>{r.worker.email}</a>}
    {r.expenseDate&&<p className={small}>Expense date · {dateOnly(r.expenseDate)}</p>}{r.assignmentId&&<p className={small}>Assignment reference · {r.assignmentId}</p>}{r.receiptMime&&<a className={subtle+" block"} href={"/api/employee/portal?receipt="+r.id}>Download receipt</a>}
    {r.reviewNote&&<p className={small}>Last agency response: {r.reviewNote}</p>}
    {!!nextStatuses(r.kind,r.status).length&&<PortalForm action="review" submit="Update request" reset={false}><input type="hidden" name="id" value={r.id}/><input type="hidden" name="version" value={r.updatedAt.toISOString()}/><label className={label}>Next status<select name="status" className={input} required><option value="">Choose status</option>{nextStatuses(r.kind,r.status).map(s=><option key={s} value={s}>{statusLabels[s]}</option>)}</select></label><label className={label}>Response visible to employee<textarea name="note" className={input} maxLength={1500} rows={3} defaultValue={r.reviewNote??""}/></label>{r.kind==="REIMBURSEMENT"&&<p className="text-xs text-slate-600">Only record payment after it was actually made outside this portal.</p>}</PortalForm>}
    </div></details>);
  return <AgencyShell name={admin.firstName} current="/admin/employee-portal">
    <Intro title="Employee portal" subtitle="Manage support and expense requests, publish private employee documents and review preferences."/>
    <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">{[["Open help requests",pending.filter(r=>r.kind==="SUPPORT").length],["Open expense requests",pending.filter(r=>r.kind==="REIMBURSEMENT").length],["Referred applications",referralCount],["Activated referrals",activatedCount]].map(([t,n])=><div key={t} className={card}><p className={small}>{t}</p><strong className="text-2xl text-[#8b1020]">{n}</strong></div>)}</div>
    <div className="grid items-start gap-4 xl:grid-cols-2">
      <div className="space-y-4"><section className={card+" space-y-3"}><h2 className={heading}>Action center ({pending.length})</h2>{!pending.length&&<p className={small}>No open requests.</p>}{requestsList(pending)}</section>
        <details className={card}><summary className="cursor-pointer font-bold">Resolved requests ({closed.length})</summary><div className="mt-3 space-y-3">{requestsList(closed)}</div></details>
        <details className={card}><summary className="cursor-pointer font-bold">Staff work preferences</summary><div className="mt-3 space-y-2">{staff.filter(s=>s.portalPreferences).map(s=>{const p=s.portalPreferences&&typeof s.portalPreferences==="object"&&!Array.isArray(s.portalPreferences)?s.portalPreferences:{};return <article key={s.id} className="border-t border-slate-200 pt-2"><strong>{s.firstName} {s.lastName}</strong><p className={small}>{[p.location,p.workType,p.shift].filter(x=>typeof x==="string"&&x).join(" · ")}</p></article>})}{staff.every(s=>!s.portalPreferences)&&<p className={small}>No work preferences saved yet.</p>}</div></details>
      </div>
      <div className="space-y-4"><section className={card+" space-y-3"}><h2 className={heading}>Publish employee document</h2><p className={small}>Upload an actual PDF for one employee. Pay statements and tax forms appear in Pay statements; other documents appear in Resources.</p><PortalForm action="publish" submit="Publish privately" confirmText="Publish this document to the selected employee's account? Confirm the employee and file are correct.">
        <label className={label}>Employee<select className={input} name="workerId" required><option value="">Choose employee</option>{staff.map(s=><option value={s.id} key={s.id}>{s.lastName}, {s.firstName}{s.email?" · "+s.email:""}</option>)}</select></label>
        <label className={label}>Document type<select className={input} name="kind" required><option value="">Choose document type</option>{Object.entries(documentKinds).map(([value,name])=><option value={value} key={value}>{name}</option>)}</select></label>
        <label className={label}>Document name<input className={input} name="title" maxLength={120} required/></label><label className={label}>Document date<input className={input} name="date" type="date" defaultValue={localDate(new Date())} required/></label><label className={label}>PDF file<input className={input} type="file" name="file" accept=".pdf,application/pdf" required/><span className="text-xs font-normal text-slate-500">Up to 10 MB.</span></label>
      </PortalForm></section>
      <section className={card+" space-y-3"}><h2 className={heading}>Employee documents ({docs.length})</h2>{!docs.length&&<p className={small}>No documents published yet.</p>}{docs.map(d=><details key={d.id} className="rounded-lg border border-slate-200 p-3"><summary className="cursor-pointer font-semibold">{d.title}{d.archivedAt?" · Archived":""}<span className={small+" block"}>{d.worker.firstName} {d.worker.lastName} · {documentKinds[d.kind as keyof typeof documentKinds]??d.kind} · {dateOnly(d.documentDate)}</span></summary><div className="mt-3 space-y-3"><a className={subtle} href={"/api/employee/portal?document="+d.id}>Download PDF</a>{!d.archivedAt&&<PortalForm action="archive" submit="Remove employee access" confirmText="Remove the employee's access to this document? The record is retained." success="Access removed."><input type="hidden" name="id" value={d.id}/></PortalForm>}</div></details>)}</section></div>
    </div>
  </AgencyShell>;
}
