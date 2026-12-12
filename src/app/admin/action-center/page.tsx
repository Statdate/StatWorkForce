import type { Metadata } from "next";
import Link from "next/link";
import { DashboardShell } from "@/components/dashboard-shell";
import { requireAgencyAdmin } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { AdminNav } from "../admin-nav";

export const metadata: Metadata = { title: "Action Center | Stat Workforce" };

function pacificDateString(date: Date) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

const displayDate = (date: Date) => date.toLocaleDateString("en-US", { timeZone: "UTC", dateStyle: "medium" });

export default async function ActionCenterPage() {
  const user = await requireAgencyAdmin();
  const today = new Date(`${pacificDateString(new Date())}T00:00:00.000Z`);
  const weekOut = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);
  const active = { isDemo: false, archivedAt: null, status: { not: "INACTIVE" as const } };
  const [pastDue, dueSoon, nurseInquiries, hospitalInquiries] = await Promise.all([
    prisma.agencyHospital.findMany({ where: { ...active, followUpAt: { lt: today } }, orderBy: { followUpAt: "asc" }, take: 50 }),
    prisma.agencyHospital.findMany({ where: { ...active, followUpAt: { gte: today, lte: weekOut } }, orderBy: { followUpAt: "asc" }, take: 50 }),
    prisma.staffingInquiry.count({ where: { type: "NURSE" } }),
    prisma.staffingInquiry.count({ where: { type: "HOSPITAL" } }),
  ]);

  return (
    <DashboardShell roleLabel="Agency admin" userName={`${user.firstName} ${user.lastName}`} nav={<AdminNav current="/admin/action-center" hasAgencyAccess />}>
      <div className="text-slate-900 [color-scheme:light]">
        <p className="text-sm font-semibold uppercase tracking-wide text-[#086b64]">Stat Workforce · Action Center</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">Follow-ups and leads</h1>
        <p className="mt-2 text-sm text-slate-600">Open items from the agency CRM. This page does not send reminders automatically.</p>

        <section className="mt-6 grid gap-3 sm:grid-cols-2">
          <Link href="/admin/inquiries?type=NURSE" className="rounded-xl border border-slate-200 bg-white p-5 hover:border-slate-400">
            <p className="text-sm font-medium text-slate-600">Website nurse inquiries</p><p className="mt-1 text-3xl font-semibold">{nurseInquiries}</p><p className="mt-1 text-xs text-slate-500">All submissions; inquiry status is not tracked yet</p>
          </Link>
          <Link href="/admin/inquiries?type=HOSPITAL" className="rounded-xl border border-slate-200 bg-white p-5 hover:border-slate-400">
            <p className="text-sm font-medium text-slate-600">Website hospital inquiries</p><p className="mt-1 text-3xl font-semibold">{hospitalInquiries}</p><p className="mt-1 text-xs text-slate-500">All submissions; inquiry status is not tracked yet</p>
          </Link>
        </section>

        <section className="mt-8">
          <div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-xl font-semibold">Past-due follow-ups</h2><p className="mt-1 text-sm text-slate-600">Agency CRM records with a follow-up date before today.</p></div><Link className="text-sm font-semibold text-[#075e58] underline" href="/admin/hospitals">Open hospital CRM</Link></div>
          {pastDue.length === 0 ? <p className="mt-3 rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600">Nothing is past due.</p> : <ul className="mt-3 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">{pastDue.map((hospital) => <li key={hospital.id} className="flex flex-wrap items-center justify-between gap-3 p-4"><div><p className="font-semibold">{hospital.facilityName}</p><p className="text-sm text-slate-600">{hospital.city ? `${hospital.city}, ${hospital.state}` : hospital.state} · {hospital.status.toLowerCase().replaceAll("_", " ")}</p></div><p className="text-sm font-medium text-rose-700">Due {displayDate(hospital.followUpAt!)}</p></li>)}</ul>}
        </section>

        <section className="mt-8">
          <h2 className="text-xl font-semibold">Due in the next 7 days</h2>
          {dueSoon.length === 0 ? <p className="mt-3 rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600">No upcoming CRM follow-ups.</p> : <ul className="mt-3 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">{dueSoon.map((hospital) => <li key={hospital.id} className="flex flex-wrap items-center justify-between gap-3 p-4"><div><p className="font-semibold">{hospital.facilityName}</p><p className="text-sm text-slate-600">{hospital.city ? `${hospital.city}, ${hospital.state}` : hospital.state} · {hospital.status.toLowerCase().replaceAll("_", " ")}</p></div><p className="text-sm text-slate-700">{displayDate(hospital.followUpAt!)}</p></li>)}</ul>}
        </section>
      </div>
    </DashboardShell>
  );
}
