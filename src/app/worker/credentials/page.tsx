import { categories, checkSelect } from "@/lib/check-catalog";
import { checklist, tones } from "@/lib/credential-tracker";
import { requireRole } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { dateOnly, demoId, isStaff, localDate } from "@/lib/agency";
import { DashboardShell } from "@/components/dashboard-shell";
import { WorkerNav } from "@/components/worker-nav";
import { StaffNav } from "../../portal-ui";
import { CredentialDesk } from "./credential-desk";

export const metadata = { title: "My credentials | Stat Workforce" };

export default async function CredentialsPage() {
  const user = await requireRole("WORKER");
  const agency = isStaff(user.hospitalId);
  const records = await prisma.credential.findMany({
    where: { userId: user.id }, orderBy: { expirationDate: "asc" },
    select: { id: true, type: true, customName: true, expirationDate: true, credentialNumber: true,
      issuingBody: true, fileName: true, fileMimeType: true, reviewStatus:true, updatedAt: true, deletedAt: true },
  });
  const profile=agency?await prisma.user.findUniqueOrThrow({where:{id:user.id},select:{checklistMail:{where:{window:{startsWith:"manual:"},accepted:{not:null}},select:{item:true,accepted:true},orderBy:{accepted:"desc"},take:30},nurseType:true,specialties:true,agencyChecks:{where:{active:true},select:checkSelect}, credentialChecklist:true}}):null;
  const rows=profile?checklist({...profile,credentials:records.filter(r=>!r.deletedAt)},new Date()).rows:[];
  const requested=rows.filter(r=>r.tone==="red"&&profile?.checklistMail.some(m=>m.item===(r.record?.id??r.check?.id??r.key)&&m.accepted&&m.accepted.getTime()>Date.now()-30*86400000));
  const missing=rows.filter(r=>!r.record&&!r.check).map(r=>r.name);
  return <DashboardShell roleLabel={agency ? "Agency staff" : "Worker"} userName={user.firstName + " " + user.lastName}
    nav={agency ? <StaffNav active="credentials" /> : <WorkerNav active="/worker/credentials" />}>
    {!!requested.length && <section className="mx-auto mb-4 max-w-4xl rounded-xl bg-amber-50 p-4 text-sm text-amber-950">
      <b>Requested by Stat Workforce</b>
      {requested.map(r=><p className="mt-1" key={r.record?.id??r.check?.id??r.key}>{r.name} · {r.check?"Contact the agency for next steps":r.label}</p>)}
    </section>}
    <CredentialDesk missing={missing} demo={user.hospitalId === demoId} today={localDate(new Date())} records={records.map(c => ({
      ...c,reviewStatus:agency?c.reviewStatus:undefined, updatedAt: c.updatedAt.toISOString(), expirationDate: c.expirationDate.toISOString().slice(0,10), deletedAt: c.deletedAt?.toISOString() ?? null,
    }))} />
    {profile && <section className="mx-auto max-w-4xl space-y-3 pb-8">
      <h2 className="text-xl font-bold">Agency checklist</h2>
      <p className="text-sm text-slate-600">Contact Stat Workforce to complete agency checks. Keep health, screening and identity records out of the credential uploader and email.</p>
      {categories.map((title,i)=>{
        const list=rows.filter(r=>r.category===i);
        return <details key={title} className="rounded-xl border border-slate-200 bg-white p-4 text-sm">
          <summary className="cursor-pointer font-semibold">{title} · {list.length?list.filter(r=>r.tone!=="green").length+" to review":"None assigned"}</summary>
          {list.map(r=><div key={r.check?.id??r.record?.id??r.key} className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
            <span>{r.name}{r.check?.expires&&" · "+dateOnly(r.check.expires)}</span><span className={"rounded-lg px-2 py-1 "+tones[r.tone]}>{r.label}</span>
          </div>)}
        </details>;
      })}
    </section>}
  </DashboardShell>;
}
