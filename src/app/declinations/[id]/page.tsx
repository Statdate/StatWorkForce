import { notFound } from "next/navigation";
import { getCurrentUser,isAgencyAdmin } from "@/lib/dal";
import { isStaff,team } from "@/lib/agency-scope";
import { isDeclination } from "@/lib/check-catalog";
import { formFor,consent } from "@/lib/declination";
import { prisma } from "@/lib/prisma";
import { Print,Signature } from "./controls";

export default async function Declaration({params}:{params:Promise<{id:string}>}) {
  const {id}=await params,user=await getCurrentUser(),admin=isAgencyAdmin(user);
  if(!admin&&(user.accountType!=="WORKER"||!isStaff(user.hospitalId)))notFound();
  const check=await prisma.agencyCheck.findFirst({
    where:{id,worker:team(false),...(admin?{}:{workerId:user.id,active:true})},
    include:{worker:{select:{firstName:true,lastName:true}},facility:{select:{facilityName:true}},
      declarations:{orderBy:{revision:"desc"}}}
  });
  if(!check||!isDeclination(check.key))notFound();
  const name=check.worker.firstName+" "+check.worker.lastName;
  const current=check.declarations.find(d=>d.revision===check.revision);
  const form=current??formFor(check.key,check.facility?.facilityName,new Date());
  const prior=check.declarations.filter(d=>d!==current);
  const receipt=(d:typeof check.declarations[number])=><section className="mt-4 space-y-4">
    <p className="whitespace-pre-line">{d.statement}</p>
    <div className="rounded-lg bg-teal-50 p-4"><strong>Electronically signed by {d.signature}</strong>
      <p>{d.signedAt.toLocaleString("en-US",{timeZone:"America/Los_Angeles",timeZoneName:"short"})}</p>
      <p className="text-xs">{d.version} · {d.checkId} / {d.revision}</p></div>
  </section>;
  return <main className="mx-auto max-w-2xl space-y-5 px-5 py-8 text-slate-900">
    <a href={admin?"/admin/staff/"+check.workerId:"/worker/credentials"} className="font-semibold text-teal-800 print:hidden">← {admin?"Staff profile":"My credentials"}</a>
    <article className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-8">
      <p className="text-sm font-bold text-teal-800">Stat Workforce LLC · Confidential occupational health</p>
      <h1 className="my-3 text-2xl font-bold">{form.title}</h1>
      <p>{name} · {form.facility}</p><p>{form.period}</p>
      {current?<>{receipt(current)}<p className="mt-3 font-semibold">{check.completedOn?"Reviewed by agency":"Signed · awaiting agency review"}</p><Print/></>:<>
        <p className="my-4 rounded-lg bg-amber-50 p-3 text-sm">{admin?"Preview only. Only the assigned employee can sign.":"Sign only if you were offered this vaccine at no cost and choose to decline. If already vaccinated, unsure, or seeking an accommodation, leave this unsigned and call (661) 235-3941."}</p>
        <p className="whitespace-pre-line">{admin?form.statement:form.statement.slice(0,-consent.length).trim()}</p>
        {!admin&&<Signature id={id} stamp={check.updatedAt.toISOString()} name={name} snapshot={JSON.stringify(form)}/>}
      </>}
      <p className="mt-5 text-sm text-slate-600">This records a decision only. It does not grant an exemption or facility clearance. Additional forms may be required.</p>
    </article>
    {prior.length>0&&<details className="print:hidden"><summary>Previous signatures ({prior.length})</summary>
      {prior.map(d=><article key={d.revision} className="mt-4 rounded-xl border p-4"><b>{d.title} · {d.period} · {d.facility}</b>{receipt(d)}</article>)}</details>}
  </main>;
}
