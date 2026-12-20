import Link from "next/link";
import {dueLabel,dueStyle} from "@/lib/staff-deadlines";
import {DashboardShell} from "@/components/dashboard-shell";
import {staffUser,dateOnly,localDate} from "@/lib/agency";
import {prisma} from "@/lib/prisma";
import {daysLeft} from "@/lib/credential-tracker";
import {assessmentTitle,sections,ratingLabel,detailFields,readAssessmentDetails,latestRevision} from "@/lib/skills";
import {upgradeUnstartedSkills} from "@/lib/data/agency-skills";
import {SkillDetailsSummary} from "@/components/pacu-details-summary";
import {StaffNav,card,button} from "../../portal-ui";
import {Assessment} from "./assessment";
import {renewSkills} from "./actions";

export default async function MySkills(){
  const user=await staffUser(),name=user.firstName+" "+user.lastName;
  await upgradeUnstartedSkills(user.id);
  const items=await prisma.skillAssessment.findMany({where:{workerId:user.id,OR:[{closedAt:null},{submittedAt:{not:null}}]},orderBy:{assignedAt:"desc"}});
  const dates=await prisma.staffDeadline.findMany({where:{workerId:user.id,item:{startsWith:"skill:"}}});
  const today=localDate(new Date());
  return <DashboardShell userName={name} roleLabel="Agency staff" nav={<StaffNav active="skills"/>}>
    <main className="mx-auto max-w-3xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><h1 className="text-2xl font-bold">Skills &amp; competencies</h1><Link href="/worker/portal/catalog" className="font-semibold text-teal-800 underline">Browse skills library</Link></div>
      <p className="text-sm text-slate-600">Rate your own experience. Each section saves when you move to the next one. Save progress before leaving.</p>
      {!items.length&&<p className={card}>No assessments assigned yet.</p>}
      {items.map(a=>{
        const due=!a.submittedAt&&!a.closedAt&&dates.find(d=>d.item==="skill:"+a.id)?.due.toISOString().slice(0,10);
        return <details key={a.id} className={card}>
        <summary className="cursor-pointer font-semibold">{assessmentTitle(a.specialty,a.revision)}{a.revision<latestRevision(a.specialty)&&!(a.specialty==="ICU"&&a.revision===1)&&<span className="ml-2 text-xs font-normal text-slate-500">Previous version</span>}
          <span className="ml-2 inline-block rounded-lg bg-teal-50 px-2 py-1 text-xs text-teal-900">{a.closedAt?"History":a.approvedAt?"Self-assessment approved":a.submittedAt?"Awaiting review":a.ratings.filter(v=>v>=0).length+" / "+a.ratings.length+" · Open"}</span>
          {due&&<span className={dueStyle(due,today)}>{dueLabel(due,today)}</span>}
          {a.expires&&<p className="mt-2 text-sm">{daysLeft(a.expires,new Date())<0?"Expired":"Renew by"} · {dateOnly(a.expires)}</p>}
        </summary>
        {a.submittedAt?<div className="mt-4 space-y-2 text-sm">
          <p>Attested by {a.attestedName} · {localDate(a.submittedAt)}. Self-reported experience only.</p>
          {a.approvedAt&&!a.closedAt&&a.expires&&daysLeft(a.expires,new Date())<=60&&<form action={renewSkills}><button className={button} name="id" value={a.id}>Start renewal</button></form>}
          {!!detailFields(a.specialty,a.revision).length&&<SkillDetailsSummary code={a.specialty} revision={a.revision} details={a.pacuDetails}/>}
          {sections(a.specialty,a.revision).map((g,i,groups)=>{const start=groups.slice(0,i).reduce((n,previous)=>n+previous.items.length,0);return <details key={g.title}><summary className="cursor-pointer font-semibold">{g.title}</summary>{g.items.map((s,j)=><p key={j}>{s} · {a.ratings[start+j]} · {ratingLabel(a.specialty,a.revision,a.ratings[start+j])}</p>)}</details>;})}
        </div>:<Assessment key={a.id+":"+a.revision} id={a.id} code={a.specialty} revision={a.revision} initial={a.ratings} initialDetails={readAssessmentDetails(a.specialty,a.revision,a.pacuDetails)} version={a.updatedAt.toISOString()} name={name}/>}
      </details>})}
    </main>
  </DashboardShell>;
}
