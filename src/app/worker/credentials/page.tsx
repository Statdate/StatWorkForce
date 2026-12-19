import { checklist } from "@/lib/credential-tracker";
import { requireRole } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { demoId, isStaff, localDate } from "@/lib/agency";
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
      issuingBody: true, fileName: true, fileMimeType: true, updatedAt: true, deletedAt: true },
  });
  const profile=agency?await prisma.user.findUniqueOrThrow({where:{id:user.id},select:{nurseType:true,specialties:true,credentialChecklist:true}}):null;
  const missing=profile?checklist({...profile,credentials:records.filter(r=>!r.deletedAt)},new Date()).rows.filter(r=>!r.record).map(r=>r.name):[];
  return <DashboardShell roleLabel={agency ? "Agency staff" : "Worker"} userName={user.firstName + " " + user.lastName}
    nav={agency ? <StaffNav active="credentials" /> : <WorkerNav active="/worker/credentials" />}>
    <CredentialDesk missing={missing} demo={user.hospitalId === demoId} today={localDate(new Date())} records={records.map(c => ({
      ...c, updatedAt: c.updatedAt.toISOString(), expirationDate: c.expirationDate.toISOString().slice(0,10), deletedAt: c.deletedAt?.toISOString() ?? null,
    }))} />
  </DashboardShell>;
}
