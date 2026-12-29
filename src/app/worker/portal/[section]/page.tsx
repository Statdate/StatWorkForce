import Link from "next/link";
import {randomBytes} from "node:crypto";
import {notFound} from "next/navigation";
import {DashboardShell} from "@/components/dashboard-shell";
import {PortalForm} from "@/components/employee-portal-form";
import {prisma} from "@/lib/prisma";
import {staffUser,workerSelect,dateOnly,localDate} from "@/lib/agency";
import {deadlineList,deadlineSelect,dueLabel,dueStyle} from "@/lib/staff-deadlines";
import {checklist} from "@/lib/credential-tracker";
import {specialties,skills,latestRevision} from "@/lib/skills";
import {documentKinds,documentSelect,expenseCategories,preferredShifts,requestSelect,rnSelfAssessment,statusLabels,supportCategories,usd,workTypes} from "@/lib/employee-portal";
import {button,card,heading,input,Intro,small,StaffNav,subtle,type StaffSection,type Query} from "@/app/portal-ui";
import {Assignments} from "../../assignments";
import {EmailAlerts} from "../../email-alerts";
import type {ReactNode} from "react";

const titles:Record<string,[string,string]>={
  tasks:["Task center","See what needs action, what is awaiting review, and where to complete it."],
  resources:["Resources","Your forms, agreements, and employee documentation."],
  pay:["Pay statements","View private payroll documents published by Stat Workforce."],
  reimbursements:["Reimbursements","Submit an expense with a receipt and follow its review."],
  contacts:["Contacts","Connect directly with Stat Workforce."],
  preferences:["Work preferences","Tell us where and when you prefer to work and choose your alerts."],
  referrals:["Share & refer","Invite colleagues to apply to Stat Workforce."],
  help:["Help center","Find answers or send a private request to the agency."],
  catalog:["Skills library","Start a self-assessment for a specialty. Agency review is required."],
};
const label="block text-sm font-semibold text-slate-800";
function Empty({children}:{children:ReactNode}){return <p className={small+" rounded-lg bg-slate-50 p-3"}>{children}</p>}
function Shortcut({href,title,description}:{href:string;title:string;description:string}){return <Link href={href} className={card+" block hover:border-teal-600"}><h3 className="font-bold text-teal-900">{title} <span aria-hidden="true">→</span></h3><p className={small+" mt-1"}>{description}</p></Link>}
function Status({value}:{value:string}){return <span className={"rounded-full px-2.5 py-1 text-xs font-semibold "+(value==="DECLINED"?"bg-red-100 text-red-900":["RESOLVED","APPROVED","PAID"].includes(value)?"bg-emerald-100 text-emerald-900":"bg-amber-100 text-amber-950")}>{statusLabels[value]??value}</span>}
async function Tasks({id}:{id:string}){
  const profile=await prisma.user.findUniqueOrThrow({where:{id},select:{...workerSelect,deadlines:deadlineSelect}});
  const now=new Date(),today=localDate(now),{rows}=checklist(profile,now),{items}=deadlineList(rows,profile.assessments,profile.deadlines);
  const open=[...items,...profile.agencyTasks.map(t=>({id:t.id,name:t.title,group:"Agency follow-up",due:t.dueAt.toISOString().slice(0,10),href:"/worker/portal/help"}))].sort((a,b)=>(a.due||"9999").localeCompare(b.due||"9999"));
  const pending=rows.filter(r=>r.tone==="yellow"&&r.record?.reviewStatus==="pending"||r.check?.signedAt&&r.tone!=="green");
  const skillsPending=profile.assessments.filter(a=>a.submittedAt&&!a.approvedAt);
  return <div className="space-y-4">
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{[["Action needed",open.length],["Awaiting review",pending.length+skillsPending.length],["Credential items current",rows.filter(r=>r.tone==="green").length]].map(([title,count])=><div key={title} className={card}><p className={small}>{title}</p><strong className="text-3xl text-[#8b1020]">{count}</strong></div>)}</div>
    <section className={card+" space-y-3"}><h2 className={heading}>Action needed ({open.length})</h2>{!open.length&&<Empty>You are up to date on outstanding checklist tasks.</Empty>}
      {open.map(t=><article key={t.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 py-3"><div><p className="font-semibold">{t.name}</p><p className={small}>{t.group}</p>{t.due&&<span className={dueStyle(t.due,today)}>{dueLabel(t.due,today)}</span>}</div><Link href={t.href} className={subtle}>{t.group==="Agency follow-up"?"Contact agency":"Complete item"}</Link></article>)}
    </section>
    <section className={card+" space-y-3"}><h2 className={heading}>Awaiting agency review</h2>{!pending.length&&!skillsPending.length&&<Empty>No submissions awaiting review.</Empty>}{pending.map((r,i)=><p key={r.key+i} className="border-t border-slate-100 py-2 text-sm">{r.name}</p>)}{skillsPending.map(a=><p key={a.id} className="border-t border-slate-100 py-2 text-sm">{specialties[a.specialty]??a.specialty}</p>)}</section>
    <div className="grid gap-3 sm:grid-cols-2"><Shortcut href="/worker/credentials" title="Credentials" description="Upload and check document requirements."/><Shortcut href="/worker/portal/catalog" title="Skills library" description="Browse specialty self-assessments."/></div>
  </div>;
}
async function Documents({id,pay}:{id:string;pay:boolean}){
  const kinds=pay?["PAY_STATEMENT","TAX_FORM"]:["CONTRACT","FORM","OFFER"];
  const docs=await prisma.employeePortalDocument.findMany({where:{workerId:id,archivedAt:null,kind:{in:kinds}},select:documentSelect,orderBy:[{documentDate:"desc"},{publishedAt:"desc"}]});
  return <section id="documents" className={card+" space-y-3"}><h2 className={heading}>{pay?"Payroll documents":"My published documents"}</h2>{!docs.length&&<Empty>{pay?"No payroll documents have been published to your account. Contact the agency with payroll questions.":"No forms or agreements have been published to your account yet."}</Empty>}
    {docs.map(d=><article key={d.id} id={"portal-"+d.id} className="scroll-mt-20 target:ring-2 target:ring-teal-600 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 py-3"><div><h3 className="font-semibold">{d.title}</h3><p className={small}>{documentKinds[d.kind as keyof typeof documentKinds]??d.kind} · {dateOnly(d.documentDate)}</p></div><a className={subtle} href={"/api/employee/portal?document="+d.id}>Download PDF</a></article>)}
  </section>;
}
async function Requests({id,expenses}:{id:string;expenses:boolean}){
  const kind=expenses?"REIMBURSEMENT":"SUPPORT";
  const requests=await prisma.employeePortalRequest.findMany({where:{workerId:id,kind},select:requestSelect,orderBy:{createdAt:"desc"},take:150});
  const assignments=expenses?await prisma.agencyResponse.findMany({where:{workerId:id,acceptedAt:{not:null},matchedAt:{not:null},declinedAt:null,request:{client:{isDemo:false}}},select:{request:{select:{id:true,unit:true,startsAt:true,client:{select:{facilityName:true}}}}},orderBy:{request:{startsAt:"desc"}}}):[];
  return <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
    <section className={card+" space-y-3"}><h2 className={heading}>{expenses?"New expense":"New support request"}</h2>
      {expenses&&!assignments.length?<Empty>You can submit an expense once you have an accepted assignment. Contact the agency if you need help with another expense.</Empty>:
      <PortalForm action="request" submit={expenses?"Submit expense":"Send request"} success="Request received. Track its status on this page.">
        <input type="hidden" name="kind" value={kind}/>
        <label className={label}>Category<select name="category" className={input} required><option value="">Select category</option>{(expenses?expenseCategories:supportCategories).map(x=><option key={x}>{x}</option>)}</select></label>
        {expenses&&<><label className={label}>Accepted assignment<select name="assignment" className={input} required><option value="">Select assignment</option>{assignments.map(({request:r})=><option key={r.id} value={r.id}>{r.client.facilityName} · {r.unit} · {localDate(r.startsAt)}</option>)}</select></label>
          <div className="grid grid-cols-2 gap-3"><label className={label}>Expense date<input className={input} type="date" name="date" max={localDate(new Date())} required/></label><label className={label}>Amount (USD)<input className={input} type="number" name="amount" min="0.01" max="100000" step="0.01" required/></label></div>
          <label className={label}>Receipt<input className={input} type="file" name="file" accept=".pdf,.png,.jpg,.jpeg,.heic,.heif,.webp" required/><span className="mt-1 block text-xs font-normal text-slate-500">PDF or image, up to 10 MB.</span></label></>}
        <label className={label}>Subject<input className={input} name="subject" maxLength={120} required/></label>
        <label className={label}>Details<textarea className={input} name="details" rows={4} maxLength={3000} required/></label>
        <p className="text-xs text-slate-600">Do not include patient information, Social Security numbers or bank details. {expenses?"Submitting an expense does not guarantee reimbursement.":""}</p>
      </PortalForm>}
    </section>
    <section className={card+" space-y-3"}><h2 className={heading}>{expenses?"Expense history":"My requests"}</h2>{!requests.length&&<Empty>No requests yet.</Empty>}{requests.map(r=><details key={r.id} id={"portal-"+r.id} className="scroll-mt-20 target:ring-2 target:ring-teal-600 rounded-lg border border-slate-200 p-3"><summary className="cursor-pointer"><span className="float-right"><Status value={r.status}/></span><strong>{r.subject}</strong><p className={small}>{r.category} · {dateOnly(r.createdAt)}{r.amountCents!==null?" · "+usd(r.amountCents):""}</p></summary><p className="mt-3 whitespace-pre-wrap text-sm">{r.details}</p>{r.expenseDate&&<p className={small}>Expense date: {dateOnly(r.expenseDate)}</p>}{r.receiptMime&&<a className={subtle} href={"/api/employee/portal?receipt="+r.id}>Download receipt</a>}{r.reviewNote&&<p className="mt-3 rounded-lg bg-slate-50 p-3 text-sm"><strong>Agency response:</strong> {r.reviewNote}</p>}</details>)}</section>
  </div>;
}
async function Preferences({id,email}:{id:string;email:string|null}){
  const profile=await prisma.user.findUniqueOrThrow({where:{id},select:{portalPreferences:true,pushRegistry:true,pushTravel:true,jobSubscriptions:{where:{email:email??""},select:{kind:true}}}});
  const pref=profile.portalPreferences&&typeof profile.portalPreferences==="object"&&!Array.isArray(profile.portalPreferences)?profile.portalPreferences:{};
  return <div className="grid gap-4 lg:grid-cols-2"><section className={card+" space-y-3"}><h2 className={heading}>Preferred work</h2><PortalForm action="preferences" submit="Save preferences" reset={false}>
    <label className={label}>Preferred locations<input name="location" className={input} defaultValue={String(pref.location??"")} maxLength={180} placeholder="City, state or region"/></label>
    <label className={label}>Assignment type<select className={input} name="workType" defaultValue={String(pref.workType??"Any")}>{workTypes.map(v=><option key={v}>{v}</option>)}</select></label>
    <label className={label}>Preferred shift<select className={input} name="shift" defaultValue={String(pref.shift??"Any")}>{preferredShifts.map(v=><option key={v}>{v}</option>)}</select></label>
    <fieldset className="space-y-2 rounded-xl border border-slate-200 p-3"><legend className="px-1 font-semibold">Mobile notifications</legend><label className="flex items-center gap-2 text-sm"><input type="checkbox" name="pushRegistry" value="yes" defaultChecked={profile.pushRegistry}/> Registry shifts</label><label className="flex items-center gap-2 text-sm"><input type="checkbox" name="pushTravel" value="yes" defaultChecked={profile.pushTravel}/> Travel jobs</label><p className="text-xs text-slate-600">Requires the Stat Workforce app to have notifications enabled.</p></fieldset>
    <p className={small}>Preferences help the agency understand your interests. Keep your profile specialties and availability updated separately.</p>
    </PortalForm></section><div className="space-y-4"><EmailAlerts email={email} kinds={profile.jobSubscriptions.map(s=>s.kind)}/><Shortcut href="/worker/profile" title="My profile" description="Contact information and specialties."/><Shortcut href="/worker/availability" title="Availability" description="Manage dates and hours for registry shifts."/></div></div>;
}
async function Referrals({id}:{id:string}){
  const code=randomBytes(12).toString("hex");
  await prisma.user.updateMany({where:{id,referralCode:null},data:{referralCode:code}});
  const profile=await prisma.user.findUniqueOrThrow({where:{id},select:{referralCode:true}});
  const [applications,activated]=await Promise.all([prisma.employeeReferral.count({where:{workerId:id}}),prisma.employeeReferral.count({where:{workerId:id,activatedAt:{not:null}}})]);
  const url="https://statworkforce.com/nurses?ref="+profile.referralCode+"#signup";
  return <div className="space-y-4"><section className={card+" space-y-3"}><h2 className={heading}>Your referral link</h2><p className={small}>Share this link with a colleague. If they choose to include your code when applying, you can see aggregate progress here. No applicant personal information is shared.</p><input className={input} aria-label="Your referral link" readOnly value={url}/><a className={button+" inline-block"} href={"mailto:?subject="+encodeURIComponent("Apply to Stat Workforce")+"&body="+encodeURIComponent(url)}>Share by email</a><p className="text-xs text-slate-600">Referral tracking does not establish a bonus or guarantee an assignment.</p></section>
    <div className="grid grid-cols-2 gap-3"><div className={card}><p className={small}>Referred applications</p><strong className="text-3xl">{applications}</strong></div><div className={card}><p className={small}>Activated accounts</p><strong className="text-3xl">{activated}</strong></div></div></div>;
}
async function Catalog({id}:{id:string}){
  const worker=await prisma.user.findUniqueOrThrow({where:{id},select:{nurseType:true,assessments:{where:{closedAt:null},select:{specialty:true,submittedAt:true,approvedAt:true}}}});
  return <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{Object.entries(specialties).map(([code,name])=>{const a=worker.assessments.find(x=>x.specialty===code);return <section key={code} className={card+" space-y-3"}><h2 className="font-bold">{name}</h2><p className={small}>{skills(code,latestRevision(code)).length} skills · Self-assessment</p>{a?<><p className="text-sm text-teal-900">{a.approvedAt?"Reviewed":a.submittedAt?"Awaiting review":"In progress"}</p><Link href="/worker/skills" className={subtle}>Open my checklists</Link></>:worker.nurseType==="RN"&&rnSelfAssessment(code)?<PortalForm action="assessment" submit="Start checklist" success="Checklist added. Open Skills checklists to complete it."><input type="hidden" name="code" value={code}/></PortalForm>:<Link href="/worker/portal/help" className={subtle}>Request checklist from agency</Link>}</section>})}</div>;
}
function Contacts(){return <div className="grid gap-3 md:grid-cols-2"><section className={card+" space-y-3"}><h2 className={heading}>Stat Workforce team</h2><p className={small}>Staffing, scheduling, credentialing and employee support.</p><a className={subtle+" block"} href="mailto:support@statworkforce.com">support@statworkforce.com</a><a className={subtle+" block"} href="tel:+16612353941">(661) 235-3941</a></section><Shortcut href="/worker/portal/help" title="Send a support request" description="Send a private request and track the agency response."/></div>}
function FAQs(){return <section className={card+" mt-4 space-y-3"}><h2 className={heading}>Common questions</h2>{[
  ["How do I express interest in a job?","Browse Jobs, review the requirements, then volunteer or send interest. An offer must be accepted before you are scheduled.","/worker/portal/jobs"],
  ["How do I complete credentialing?","Open the Task center for outstanding requirements and submit documents in Credentials.","/worker/portal/tasks"],
  ["Where can I correct a missed punch?","Open Timecards and submit a correction with your justification. The agency reviews it before hours update.","/worker/timecards"],
  ["Where can I find my pay statements?","Published documents are stored in Pay statements. For missing documents or questions, contact the agency.","/worker/portal/pay"],
].map(([q,a,href])=><details key={q} className="border-t border-slate-200 pt-3"><summary className="cursor-pointer font-semibold">{q}</summary><p className={small+" my-2"}>{a}</p><Link href={href} className={subtle}>Open section</Link></details>)}</section>}
export default async function Portal({params,searchParams}:{params:Promise<{section:string}>;searchParams:Promise<Query>}){
  const user=await staffUser(),{section}=await params;
  if(section==="jobs"||section==="assignments")return <Assignments query={await searchParams} view={section}/>;
  if(!Object.hasOwn(titles,section))notFound();
  const [title,subtitle]=titles[section];
  return <DashboardShell userName={user.firstName+" "+user.lastName} roleLabel="Agency staff" nav={<StaffNav active={section as StaffSection}/>}><Intro title={title} subtitle={subtitle}/>
    {section==="tasks"&&<Tasks id={user.id}/>}
    {section==="resources"&&<div className="space-y-4"><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"><Shortcut href="/worker/credentials" title="Credentialing forms" description="Required acknowledgments, forms and documents."/><Shortcut href="/worker/portal/catalog" title="Specialty skills library" description="Find self-assessments by clinical specialty."/><Shortcut href="/worker/portal/pay" title="Pay statements" description="Payroll documents and tax forms."/><Shortcut href="/worker/timecards" title="Timesheets" description="Review, correct or print your timecards."/><Shortcut href="/privacy" title="Privacy policy" description="Read how Stat Workforce handles your information."/><Shortcut href="/worker/portal/help" title="Employee assistance" description="Ask the agency for a form or guidance."/></div><Documents id={user.id} pay={false}/></div>}
    {section==="pay"&&<div className="space-y-4"><Documents id={user.id} pay/><Shortcut href="/worker/timecards" title="Recorded time" description="Review hours and punches; payroll documents are published separately."/><Shortcut href="/worker/portal/help" title="Payroll question" description="Contact the agency about a statement or pay issue."/></div>}
    {section==="reimbursements"&&<Requests id={user.id} expenses/>}
    {section==="contacts"&&<Contacts/>}
    {section==="preferences"&&<Preferences id={user.id} email={user.email}/>}
    {section==="referrals"&&<Referrals id={user.id}/>}
    {section==="help"&&<><Requests id={user.id} expenses={false}/><FAQs/></>}
    {section==="catalog"&&<Catalog id={user.id}/>}
  </DashboardShell>;
}
