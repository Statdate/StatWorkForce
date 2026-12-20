import Link from "next/link";
import {notFound} from "next/navigation";
import {requireAgencyAdmin} from "@/lib/dal";
import {prisma} from "@/lib/prisma";
import {team,dateOnly,localDate} from "@/lib/agency";
import {learningCourses} from "@/lib/training-catalog";
import {AgencyShell} from "../../../agency-shell";
import {CheckForm} from "../../check-controls";
import {button,card,input,Intro,small,subtle} from "@/app/portal-ui";

export default async function StaffTraining({params}:{params:Promise<{id:string}>}){
  const admin=await requireAgencyAdmin(),{id}=await params;
  const worker=await prisma.user.findFirst({where:{id,...team(false)},select:{firstName:true,lastName:true,agencyChecks:{
    where:{active:true,facilityId:null,scope:"",key:{in:learningCourses.map(c=>c.key)}},select:{id:true,key:true,completedOn:true,expires:true,updatedAt:true,
      learningAttempts:{orderBy:{completedAt:"desc"},take:20,select:{id:true,title:true,revision:true,correct:true,total:true,passed:true,completedAt:true}},
      staffDocuments:{where:{removedAt:null},select:{id:true,label:true,uploadedAt:true},orderBy:{uploadedAt:"desc"},take:20}}
  }}});
  if(!worker)notFound();
  const today=localDate(new Date());
  return <AgencyShell current="/admin/staff" name={admin.firstName}>
    <Link href={"/admin/staff/"+id} className={subtle}>← Staff profile</Link>
    <Intro title={worker.firstName+" "+worker.lastName+" · Learning & training"} subtitle="Assign learning, review evidence, and track knowledge checks. Training clearance is separate from awareness."/>
    <section className={card+" mb-4"}>
      <h2 className="font-bold">Assign courses</h2>
      <CheckForm worker={id} demo={false}>
        <input name="category" value="3" type="hidden"/>
        <div className="grid gap-2 sm:grid-cols-2">{learningCourses.map(c=>{
          const assigned=worker.agencyChecks.some(a=>a.key===c.key);
          return <label key={c.key} className="flex gap-2 text-sm"><input type="checkbox" name="check" value={c.key} defaultChecked={assigned} disabled={assigned}/>{c.title}{assigned?" · Assigned":""}</label>;
        })}</div>
        <button name="action" value="assign" className={button}>Assign selected training</button>
      </CheckForm>
    </section>
    <div className="grid gap-3">{learningCourses.map(c=>{
      const item=worker.agencyChecks.find(a=>a.key===c.key);
      if(!item)return null;
      return <section className={card+" space-y-3"} key={c.key}>
        <div className="flex flex-wrap justify-between gap-2"><div><h2 className="font-bold">{c.title}</h2><p className={small}>{c.kind==="native"?"Stat Workforce awareness · auto-scored":"External course · agency review"}</p></div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold">{!item.completedOn?"Outstanding":item.expires&&item.expires.toISOString().slice(0,10)<today?"Expired":"Current"}</span></div>
        <p className={small}>{c.note}</p>
        <a href={c.source} className={subtle} target="_blank" rel="noreferrer">Official resource ↗</a>
        {item.completedOn&&<p className="text-sm">Recorded {dateOnly(item.completedOn)}{item.expires?" · Renew "+dateOnly(item.expires):""}</p>}
        {!!item.learningAttempts.length&&<details><summary className="font-semibold">Latest knowledge checks ({item.learningAttempts.length})</summary>
          {item.learningAttempts.map(a=><div key={a.id} className="flex flex-wrap justify-between border-t border-slate-200 py-2 text-sm"><span>{dateOnly(a.completedAt)} · Revision {a.revision}</span><b>{a.correct}/{a.total} · {a.passed?"Passed":"Not passed"}</b></div>)}</details>}
        {c.kind==="external"&&<><h3 className="font-semibold">Submitted evidence</h3>
          {!item.staffDocuments.length&&<p className={small}>No record uploaded.</p>}
          {item.staffDocuments.map(d=><p key={d.id}><a className={subtle} href={"/api/admin/staff/"+id+"/documents?file="+d.id} target="_blank" rel="noreferrer">{d.label} · {dateOnly(d.uploadedAt)}</a></p>)}
          <p className={small}>Review the document, completion date, required duration, and agency or facility supplements. Record completion only if applicable requirements are met.</p>
          <CheckForm worker={id} demo={false} key={item.updatedAt.toISOString()}><input type="hidden" name="id" value={item.id}/><input type="hidden" name="version" value={item.updatedAt.toISOString()}/>
            <div className="grid gap-2 sm:grid-cols-2"><label>Completion date<input name="date" type="date" className={input} required max={today} defaultValue={item.completedOn?.toISOString().slice(0,10)??today}/></label>
            <label>Renew by<input name="renew" type="date" className={input} defaultValue={item.expires?.toISOString().slice(0,10)} required={c.key==="HARASSMENT"||c.key==="BLOODBORNE"}/></label></div>
            <label className="flex gap-2"><input type="checkbox" required/>I reviewed the evidence and confirmed applicable agency and facility requirements.</label>
            <button className={button} name="action" value="complete">Verify completion</button>
          </CheckForm></>}
      </section>;
    })}</div>
  </AgencyShell>;
}
