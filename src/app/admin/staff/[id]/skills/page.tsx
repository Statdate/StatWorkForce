import Link from "next/link";
import {notFound} from "next/navigation";
import {dateOnly,localDate,team} from "@/lib/agency";
import {requireAgencyAdmin} from "@/lib/dal";
import {prisma} from "@/lib/prisma";
import {levels,skills,specialties,declaration} from "@/lib/skills";
import {categoryOf,checkName,checkSelect} from "@/lib/check-catalog";
import {daysLeft} from "@/lib/credential-tracker";
import {SkillButton,PrintReport} from "../../skill-button";
import {AgencyShell} from "../../../agency-shell";
import {card,button,input,line,subtle} from "../../../../portal-ui";

export default async function Reviews({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{mode?:string;facility?:string;assessment?:string}>}){
  const owner=await requireAgencyAdmin();
  const {id}=await params,{mode,facility,assessment}=await searchParams;
  const demo=mode==="demo",now=new Date();
  const n=await prisma.user.findFirst({where:{id,...team(demo)},select:{
    firstName:true,lastName:true,nurseType:true,
    assessments:{orderBy:{assignedAt:"desc"}},
    agencyChecks:{where:{active:true},select:checkSelect},
  }});
  if(!n)notFound();
  const hospitals=await prisma.agencyHospital.findMany({where:{archivedAt:null,isDemo:demo},select:{id:true,facilityName:true,clearanceKeys:true},orderBy:{facilityName:"asc"}});
  const profile="/admin/staff/"+id, suffix=demo?"?mode=demo":"";
  const ready=n.assessments.filter(a=>a.approvedAt&&!a.closedAt&&a.expires&&daysLeft(a.expires,now)>=0);
  const hospital=hospitals.find(h=>h.id===facility);
  const report=ready.find(a=>a.id===assessment);
  const name=n.firstName+" "+n.lastName+", "+n.nurseType;
  if(facility||assessment){
    if(!hospital||!report||!report.submittedAt||!report.expires)notFound();
    const training=n.agencyChecks.filter(c=>[3,4].includes(categoryOf(c.key))&&(!c.facilityId||c.facilityId===hospital.id)&&(!c.facilityId||c.facility!==null));
    const outstanding=hospital.clearanceKeys.filter(key=>[3,4].includes(categoryOf(key))&&!training.some(c=>c.facilityId===hospital.id&&c.key===key&&c.completedOn&&(!c.expires||daysLeft(c.expires,now)>=0)));
    const completed=training.filter(c=>c.completedOn&&(!c.expires||daysLeft(c.expires,now)>=0));
    return <main className="mx-auto max-w-4xl space-y-4 bg-white p-5 text-sm text-slate-900 print:p-0">
      <div className={line+" print:hidden"}><Link className={subtle} href={profile+"/skills"+suffix}>← Reviews</Link><PrintReport/></div>
      <p className="font-bold uppercase tracking-wider text-red-900">Stat Workforce · {demo?"DEMO · ":""}Competency report · {localDate(now)}</p>
      <h1 className="text-2xl font-bold">{hospital.facilityName}</h1><h2 className="text-lg font-bold">{name} · {specialties[report.specialty]}</h2>
      <p>Self-assessment attested {localDate(report.submittedAt)} · Reviewed {localDate(report.approvedAt!)} · Renewal {dateOnly(report.expires)}</p>
      <p className="rounded-lg border border-slate-300 p-3">Ratings reflect the nurse’s own experience. Approval records agency review only. This report does not establish clinical validation or clearance for placement.</p>
      <h3 className="font-bold">Separately recorded training and facility checks</h3>
      {!!outstanding.length&&<p>{outstanding.length} facility training or orientation requirements still need review.</p>}
      {!completed.length&&<p>No current verified training or facility checks recorded.</p>}
      {completed.map(c=><p key={c.id}>{checkName(c)} · Verified {dateOnly(c.completedOn!)}{c.expires&&" · Renew "+dateOnly(c.expires)}</p>)}
      <h3 className="font-bold">Self-reported skills</h3>
      <p>{levels.map((l,i)=>i+" "+l).join(" · ")}</p>
      <table className="w-full text-left text-xs"><thead><tr><th>Skill</th><th>Rating</th></tr></thead><tbody>
        {skills(report.specialty).map((skill,i)=><tr className="break-inside-avoid border-b border-slate-200" key={i}><td className="py-1">{skill}</td><td>{report.ratings[i]}</td></tr>)}
      </tbody></table>
    </main>;
  }
  return <AgencyShell name={owner.firstName} demo={demo} current="/admin/staff">
    <Link className={subtle} href={profile+suffix}>← Staff profile</Link>
    <h1 className="my-4 text-2xl font-bold">{name} · Skills review</h1>
    <p className="mb-4 text-sm">Approval acknowledges a self-assessment. Record observed skills and exam results separately in Competency and training.</p>
    {!!ready.length&&!!hospitals.length&&<form className={card+" mb-4 flex flex-wrap items-end gap-3 text-sm"}>
      {demo&&<input type="hidden" name="mode" value="demo"/>}
      <label className="min-w-0">Hospital<select name="facility" className={input} defaultValue="" required><option value="">Choose hospital</option>{hospitals.map(h=><option value={h.id} key={h.id}>{h.facilityName}</option>)}</select></label>
      <label className="min-w-0">Approved checklist<select className={input} name="assessment">{ready.map(a=><option key={a.id} value={a.id}>{specialties[a.specialty]}</option>)}</select></label>
      <button className={button}>Generate report</button>
    </form>}
    {n.assessments.map(a=>{
      const props={workerId:id,code:a.specialty,demo,id:a.id};
      const items=skills(a.specialty);
      const gaps=items.filter((_,i)=>a.ratings[i]<3);
      return <section id={a.closedAt?undefined:a.specialty} key={a.id} className={card+" mb-4 space-y-3 text-sm"}>
        <h2 className="text-lg font-bold">{specialties[a.specialty]} · {a.closedAt?"History":a.approvedAt?"Approved":a.submittedAt?"Awaiting review":"Assigned"}</h2>
        <p>Assigned {localDate(a.assignedAt)}{a.assignedBy==="activation"?" · Automatic":a.assignedBy==="activation-override"?" · Custom at activation":""} · {a.ratings.filter(v=>v>=0).length} / {items.length} rated{a.expires&&" · Renew by "+dateOnly(a.expires)}</p>
        {a.submittedAt&&<>
          <p>{a.attestedName} · {localDate(a.submittedAt)} · {declaration}</p>
          <details className="rounded-lg bg-amber-50 p-3"><summary className="font-semibold">Review ratings 0–2 ({gaps.length})</summary>
            {items.map((s,i)=>a.ratings[i]<3&&<p key={i}>{s} · {levels[a.ratings[i]]}</p>)}
          </details>
          <details><summary className={subtle}>All responses</summary>{items.map((s,i)=><p key={i}>{s} · {a.ratings[i]} · {levels[a.ratings[i]]}</p>)}</details>
        </>}
        {!a.closedAt&&<div className={line}>
          {a.submittedAt?!a.approvedAt&&<SkillButton {...props} action="approve" label="Approve self-assessment"/>:<SkillButton {...props} action="remind" label="Email reminder"/>}
          {a.submittedAt?<SkillButton {...props} action="reassess" label="Request reassessment"/>:<SkillButton {...props} action="cancel" label="Withdraw assignment"/>}
        </div>}
      </section>;
    })}
    {!n.assessments.length&&<p>Assign a checklist from the staff profile to start.</p>}
  </AgencyShell>;
}
