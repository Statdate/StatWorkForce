import { Overview } from "./overview";
import type { PageProps } from "../portal-ui";
import type { Metadata } from "next";
import Link from "next/link";
import { DashboardShell } from "@/components/dashboard-shell";
import { isAgencyAdmin, requireRole } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { AdminNav } from "./admin-nav";

export const metadata: Metadata = { title: "Admin overview | Stat Workforce" };

const dateTime = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/Los_Angeles",
});

function pacificTodayStart() {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const value = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return new Date(`${value.year}-${value.month}-${value.day}T00:00:00.000Z`);
}

export default async function AdminPage({ searchParams }: PageProps) {
  const user = await requireRole("ADMIN");
  if (isAgencyAdmin(user)) return <Overview query={await searchParams} />;
  const now = new Date();
  const todayPT = pacificTodayStart();
  const expiringBy = new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000);
  const workerWhere = { hospitalId: user.hospitalId, accountType: "WORKER" as const };
  const canViewAgencyInquiries = isAgencyAdmin(user);
  const [totalWorkers, activeWorkers, workersWithoutCredentials, expiredCredentials, expiringCredentials, openCallIns, hospitalInquiries, nurseInquiries, recentInquiries, hospitalProspects, dueFollowUps] = await Promise.all([
    prisma.user.count({ where: workerWhere }),
    prisma.user.count({ where: { ...workerWhere, isActive: true } }),
    prisma.user.count({ where: { ...workerWhere, credentials: { none: { deletedAt: null } } } }),
    prisma.credential.count({ where: { deletedAt: null, user: { hospitalId: user.hospitalId }, expirationDate: { lt: now } } }),
    prisma.credential.count({ where: { deletedAt: null, user: { hospitalId: user.hospitalId }, expirationDate: { gte: now, lte: expiringBy } } }),
    prisma.callIn.count({ where: { status: "OPEN", shift: { unit: { hospitalId: user.hospitalId } } } }),
    canViewAgencyInquiries ? prisma.staffingInquiry.count({ where: { type: "HOSPITAL" } }) : 0,
    canViewAgencyInquiries ? prisma.staffingInquiry.count({ where: { type: "NURSE" } }) : 0,
    canViewAgencyInquiries ? prisma.staffingInquiry.findMany({ orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 5 }) : [],
    canViewAgencyInquiries ? prisma.agencyHospital.count({ where: { archivedAt: null } }) : 0,
    canViewAgencyInquiries ? prisma.agencyHospital.count({ where: { archivedAt: null, status: { not: "INACTIVE" }, followUpAt: { lte: todayPT } } }) : 0,
  ]);

  const workforceCards = [
    { label: "Workforce accounts", value: totalWorkers, detail: `${activeWorkers} active`, href: "/admin/hospital-overview" },
    { label: "Workers without credentials", value: workersWithoutCredentials, detail: "In the existing workforce system", href: "/admin/credentials" },
    { label: "Expired credentials", value: expiredCredentials, detail: "Across the existing workforce system", href: "/admin/credentials" },
    { label: "Credentials expiring in 60 days", value: expiringCredentials, detail: "Across the existing workforce system", href: "/admin/credentials" },
    { label: "Open call-ins", value: openCallIns, detail: "Existing workforce schedule", href: "/admin/hospital-overview" },
  ];
  const cards = canViewAgencyInquiries ? [
      { label: "Hospital inquiries", value: hospitalInquiries, detail: "Public contact form submissions", href: "/admin/inquiries?type=HOSPITAL" },
      { label: "Nurse inquiries", value: nurseInquiries, detail: "Public contact form submissions", href: "/admin/inquiries?type=NURSE" },
      { label: "Hospital CRM records", value: hospitalProspects, detail: "Active prospect and client records", href: "/admin/hospitals" },
      { label: "Follow-ups due", value: dueFollowUps, detail: "Due today or overdue", href: "/admin/action-center" },
  ] : workforceCards;

  return (
    <DashboardShell roleLabel={canViewAgencyInquiries ? "Agency admin" : "Hospital admin"} userName={`${user.firstName} ${user.lastName}`} nav={<AdminNav current="/admin" hasAgencyAccess={canViewAgencyInquiries} />}>
      <div className="text-slate-900 [color-scheme:light]">
        <p className="text-sm font-semibold uppercase tracking-wide text-[#086b64]">Stat Workforce · {canViewAgencyInquiries ? "Agency" : "Hospital"}</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">Overview</h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
          {canViewAgencyInquiries
            ? "Review inquiries, track hospital relationships and plan your next follow-ups."
            : "Review your facility’s workforce, credentials and open call-ins."}
        </p>

        <section aria-label="Current records" className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {cards.map((card) => (
            <Link key={card.label} href={card.href} className="rounded-xl border border-slate-200 bg-white p-4 transition hover:border-slate-400 hover:shadow-sm">
              <p className="text-sm font-medium text-slate-600">{card.label}</p>
              <p className="mt-2 text-3xl font-semibold tabular-nums">{card.value}</p>
              <p className="mt-1 text-xs text-slate-500">{card.detail}</p>
            </Link>
          ))}
        </section>

        {canViewAgencyInquiries && <section className="mt-8 rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
            <div>
              <h2 className="text-lg font-semibold">Recent website inquiries</h2>
              <p className="mt-1 text-sm text-slate-600">New messages from hospitals, nurses, and general contacts.</p>
            </div>
            <Link href="/admin/inquiries" className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold hover:bg-slate-50">Open inquiry list</Link>
          </div>
          {recentInquiries.length ? (
            <ul className="divide-y divide-slate-200">
              {recentInquiries.map((item) => (
                <li key={item.id} className="flex flex-wrap items-start justify-between gap-2 px-5 py-4">
                  <div>
                    <p className="font-medium">{item.name} <span className="font-normal text-slate-500">· {item.type.toLowerCase()}</span></p>
                    <p className="mt-1 line-clamp-2 text-sm text-slate-600">{item.details || item.message}</p>
                  </div>
                  <time className="text-xs text-slate-500" dateTime={item.createdAt.toISOString()}>{dateTime.format(item.createdAt)} PT</time>
                </li>
              ))}
            </ul>
          ) : <p className="px-5 py-6 text-sm text-slate-600">No website inquiries yet.</p>}
        </section>}

      </div>
    </DashboardShell>
  );
}
