import Link from "next/link";
import {staffUser,dateOnly,localDate} from "@/lib/agency";
import {prisma} from "@/lib/prisma";
import {learningCourses} from "@/lib/training-catalog";
import {StaffNav,Intro,card,heading,small,subtle,input} from "@/app/portal-ui";
import {DashboardShell} from "@/components/dashboard-shell";
import {TrainingForm} from "./training-form";

export const metadata={title:"Learning & training | Stat Workforce"};
export default async function TrainingPage(){
  const user=await staffUser(),today=localDate(new Date());
  const checks=await prisma.agencyCheck.findMany({where:{workerId:user.id,active:true,facilityId:null,scope:"",key:{in:learningCourses.map(c=>c.key)}},select:{
    id:true,key:true,completedOn:true,expires:true,learningAttempts:{orderBy:{completedAt:"desc"},take:1,select:{correct:true,total:true,passed:true,completedAt:true}},
    staffDocuments:{where:{removedAt:null},select:{id:true,uploadedAt:true},orderBy:{uploadedAt:"desc"},take:1}
  }});
  const current=(c:typeof checks[number])=>!!c.completedOn&&(!c.expires||c.expires.toISOString().slice(0,10)>=today);
  const done=checks.filter(current).length;
  return <DashboardShell roleLabel="Agency staff" userName={user.firstName+" "+user.lastName} nav={<StaffNav active="training"/>}>
    <Intro title="Learning & training" subtitle="Assigned courses, knowledge checks and training records."/>
    <div className={card+" mb-4 space-y-2"}><div className="flex flex-wrap justify-between gap-2"><strong>{done} of {checks.length} assigned items current</strong><Link href="/worker/credentials" className={subtle}>Credential checklist</Link></div>
      <progress aria-label="Training checklist progress" className="h-3 w-full accent-teal-800" max={Math.max(checks.length,1)} value={done}/>
      <p className={small}>Complete required training during approved paid time. If you need assistance, contact Stat Workforce; do not enter patient information.</p>
    </div>
    <div className="space-y-3">{[...learningCourses].sort((a,b)=>Number(!checks.some(c=>c.key===a.key))-Number(!checks.some(c=>c.key===b.key))).map(course=>{
      const check=checks.find(c=>c.key===course.key),complete=check&&current(check);
      const evidence=check?.staffDocuments[0],attempt=check?.learningAttempts[0];
      const awaiting=!!(evidence&&(!check?.completedOn||evidence.uploadedAt>check.completedOn));
      const status=!check?"Not assigned":complete?"Current":awaiting?"Evidence submitted":check.completedOn?"Renewal due":"Required";
      return <details key={course.key} className={card} open={false}>
        <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-3"><div><h2 className="font-bold">{course.title}</h2><p className={small}>{course.kind==="native"?"Stat Workforce awareness module":"External training / evidence review"}</p></div>
          <span className={"rounded-full px-3 py-1 text-xs font-semibold "+(complete?"bg-emerald-100 text-emerald-900":!check?"bg-slate-100 text-slate-600":"bg-amber-100 text-amber-950")}>{status}</span></summary>
        <div className="mt-3 space-y-3"><p className={small}>{course.note}</p>
          <a href={course.source} target="_blank" rel="noreferrer" className={subtle}>Open official training resource ↗</a>
          {check?.completedOn&&<p className="text-sm">Recorded {dateOnly(check.completedOn)}{check.expires?" · Renew "+dateOnly(check.expires):""}</p>}
          {attempt&&<p className={small}>Last assessment: {attempt.correct}/{attempt.total} · {dateOnly(attempt.completedAt)}</p>}
          {evidence&&<p className={small}>Latest evidence submitted {dateOnly(evidence.uploadedAt)}.</p>}
          {check&&!complete&&course.kind==="native"&&<>
            {course.video?.startsWith("https://www.youtube.com/embed/")?<iframe className="aspect-video w-full max-w-xl rounded-lg border border-slate-200" src={course.video} loading="lazy" title={course.videoTitle} allowFullScreen referrerPolicy="strict-origin-when-cross-origin"/>:
              course.video?<div className="max-w-xl space-y-1"><video controls preload="none" className="aspect-video w-full rounded-lg bg-slate-900" src={course.video} aria-label={course.videoTitle}/>{course.transcript&&<a href={course.transcript} className={subtle} target="_blank" rel="noreferrer">Accessible transcript (CDC)</a>}</div>:null}
            <p className="text-xs text-slate-500">Supplemental video. Read the lesson and pass the assessment; playback alone does not record training.</p>
            <ol className="space-y-2 rounded-xl bg-slate-50 p-4 text-sm">{course.lessons.map((v,i)=><li key={v}><b>{i+1}.</b> {v}</li>)}</ol>
            <TrainingForm check={check.id} action="quiz" submit="Submit knowledge check">
              <input type="hidden" name="revision" value={course.revision}/>
              <h3 className={heading}>Knowledge check · 80% to pass</h3>
              {course.questions.map((q,i)=><fieldset key={q.prompt} className="space-y-2 rounded-lg border border-slate-200 p-3"><legend className="px-1 font-semibold">{i+1}. {q.prompt}</legend>
                {q.choices.map((choice,j)=><label key={choice} className="flex cursor-pointer gap-2 text-sm"><input type="radio" name={"answer"+i} value={j} required className="accent-teal-800"/>{choice}</label>)}</fieldset>)}
              <label className="flex gap-2 text-sm"><input type="checkbox" name="attest" value="yes" required/>I reviewed the lesson and completed this assessment myself.</label>
            </TrainingForm>
          </>}
          {check&&!complete&&course.kind==="external"&&<TrainingForm check={check.id} action="certificate" submit="Submit training evidence">
            <label className="block text-sm font-semibold">Completion certificate or approved training record (PDF)<input type="file" name="file" accept=".pdf,application/pdf" className={input} required/></label>
            <p className={small}>10 MB maximum. Only your completion evidence, not patient or medical records. Uploading does not mark training current.</p>
          </TrainingForm>}
          {!check&&<p className={small}>Contact the agency to assign this course.</p>}
        </div>
      </details>;
    })}</div>
  </DashboardShell>;
}
