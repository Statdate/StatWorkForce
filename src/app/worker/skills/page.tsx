import {dueLabel,dueStyle} from "@/lib/staff-deadlines";
import {DashboardShell} from "@/components/dashboard-shell";
import {staffUser,dateOnly,localDate} from "@/lib/agency";
import {prisma} from "@/lib/prisma";
import {daysLeft} from "@/lib/credential-tracker";
import {assessmentTitle,levels,skills} from "@/lib/skills";
import {StaffNav,card,button} from "../../portal-ui";
import {Assessment} from "./assessment";
import {renewSkills} from "./actions";

export default async function MySkills(){
  const user=await staffUser(),name=user.firstName+" "+user.lastName;
  const items=await prisma.skillAssessment.findMany({where:{workerId:user.id,OR:[{closedAt:null},{submittedAt:{not:null}}]},orderBy:{assignedAt:"desc"}});
  const dates=await prisma.staffDeadline.findMany({where:{workerId:user.id,item:{startsWith:"skill:"}}});
  const today=localDate(new Date());
  return <DashboardShell userName={name} roleLabel="Agency staff" nav={<StaffNav active="skills"/>}>
    <main className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-2xl font-bold">Skills &amp; competencies</h1>
      <p className="text-sm text-slate-600">Rate your own experience. Each section saves when you move to the next one. Save progress before leaving.</p>
      {!items.length&&<p className={card}>No assessments assigned yet.</p>}
      {items.map(a=>{
        const due=!a.submittedAt&&!a.closedAt&&dates.find(d=>d.item==="skill:"+a.id)?.due.toISOString().slice(0,10);
        return <details key={a.id} className={card}>
        <summary className="cursor-pointer font-semibold">{assessmentTitle(a.specialty,a.revision)}
          <span className="ml-2 inline-block rounded-lg bg-teal-50 px-2 py-1 text-xs text-teal-900">{a.closedAt?"History":a.approvedAt?"Self-assessment approved":a.submittedAt?"Awaiting review":a.ratings.filter(v=>v>=0).length+" / "+a.ratings.length+" · Open"}</span>
          {due&&<span className={dueStyle(due,today)}>{dueLabel(due,today)}</span>}
          {a.expires&&<p className="mt-2 text-sm">{daysLeft(a.expires,new Date())<0?"Expired":"Renew by"} · {dateOnly(a.expires)}</p>}
        </summary>
        {a.submittedAt?<div className="mt-4 space-y-2 text-sm">
          <p>Attested by {a.attestedName} · {localDate(a.submittedAt)}. Self-reported experience only.</p>
          {a.approvedAt&&!a.closedAt&&a.expires&&daysLeft(a.expires,new Date())<=60&&<form action={renewSkills}><button className={button} name="id" value={a.id}>Start renewal</button></form>}
          {skills(a.specialty,a.revision).map((s,i)=><p key={i}>{s} · {a.ratings[i]} · {levels[a.ratings[i]]}</p>)}
        </div>:<Assessment id={a.id} code={a.specialty} revision={a.revision} initial={a.ratings} version={a.updatedAt.toISOString()} name={name}/>}
      </details>})}
    </main>
  </DashboardShell>;
}
