import {IntakeButton} from "../../hospital-intake/send";
import type { Metadata } from "next";
import Link from "next/link";
import { requireAgencyAdmin } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { AgencyShell } from "../agency-shell";

export const metadata: Metadata = { title: "Website inquiries | Stat Workforce" };

const labels = { NURSE: "Nurse", HOSPITAL: "Hospital", GENERAL: "General" };
const dateTime = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short", hourCycle: "h23",
  timeZone: "America/Los_Angeles",
});
const pageSize = 30;

export default async function AdminInquiriesPage({ searchParams }: {
  searchParams: Promise<{ type?: string; page?: string }>;
}) {
  const user = await requireAgencyAdmin();
  const query = await searchParams;
  const selectedType = ["NURSE", "HOSPITAL", "GENERAL"].includes(query.type ?? "")
    ? query.type as keyof typeof labels
    : undefined;
  const parsedPage = Number(query.page);
  const page = Number.isInteger(parsedPage) && parsedPage > 0 && parsedPage <= 10000 ? parsedPage : 1;
  const where = selectedType ? { type: selectedType } : {};
  const [rows, total, counts] = await Promise.all([
    prisma.staffingInquiry.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize + 1,
    }),
    prisma.staffingInquiry.count({ where }),
    prisma.staffingInquiry.groupBy({ by: ["type"], _count: { _all: true } }),
  ]);
  const nextPage = rows.length > pageSize;
  const visible = rows.slice(0, pageSize);
  const intakes=await prisma.hospitalIntake.findMany({where:{source:{in:visible.filter(r=>r.type==="HOSPITAL").map(r=>"lead:"+r.id)}},
    select:{id:true,source:true,recipient:true,sentAt:true,expiresAt:true,submittedAt:true,reviewedAt:true,facilityId:true}});
  const countByType = new Map(counts.map((entry) => [entry.type, entry._count._all]));

  return (
    <AgencyShell name={user.firstName} current="/admin/inquiries">
      <div className="text-slate-900 [color-scheme:light]">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">Website inquiries</h1>
            <p className="mt-2 text-sm text-slate-600">Contact form submissions</p>
          </div>
          <p className="text-sm text-slate-600">{total} {total === 1 ? "inquiry" : "inquiries"}</p>
        </div>



        <nav aria-label="Filter inquiries" className="mt-6 flex flex-wrap gap-2">
          {[
            { value: "all", label: "All" },
            { value: "HOSPITAL", label: "Hospital" },
            { value: "NURSE", label: "Nurse" },
            { value: "GENERAL", label: "General" },
          ].map(({ value, label }) => {
            const href = value === "all" ? "/admin/inquiries" : `/admin/inquiries?type=${value}`;
            const active = (selectedType ?? "all") === value;
            return <Link key={value} href={href} aria-current={active ? "page" : undefined}
              className={`min-h-10 rounded-full px-4 py-2 text-sm font-medium ${active ? "bg-slate-900 text-white" : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"}`}>
              {label} · {value === "all" ? counts.reduce((sum, entry) => sum + entry._count._all, 0) : countByType.get(value as keyof typeof labels) ?? 0}
            </Link>;
          })}
        </nav>

        <section className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-white">
          {visible.length === 0 ? <p className="p-5 text-sm text-slate-600">No matching inquiries yet.</p> : (
            <ul className="divide-y divide-slate-200">
              {visible.map((row) => (
                <li key={row.id} className="px-5 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-[#086b64]">{labels[row.type]}</p>
                    <time className="text-xs text-slate-500" dateTime={row.createdAt.toISOString()}>{dateTime.format(row.createdAt)} PT</time>
                  </div>
                  <h2 className="mt-2 text-lg font-semibold">{row.name}</h2>
                  <a className="mt-1 inline-block text-sm text-[#075e58] underline underline-offset-2" href={`mailto:${row.email}`}>{row.email}</a>
                  {row.details && <p className="mt-2 text-sm font-medium text-slate-700">{row.details}</p>}
                  {row.message.length > 150 ? <details className="mt-2 text-sm leading-6">
                    <summary className="text-slate-600">{row.message.slice(0, 120)}… <span className="font-semibold text-teal-800">Full message</span></summary>
                    <p className="whitespace-pre-wrap py-2">{row.message}</p>
                  </details> : <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">{row.message}</p>}
                  {row.type==="HOSPITAL"&&<IntakeButton source={"lead:"+row.id} email={row.email} status={intakes.find(i=>i.source==="lead:"+row.id)}/>}
                  {row.type==="HOSPITAL" && <Link className="mt-3 inline-block rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-sm font-semibold text-teal-900" href={"/admin/hospitals?inquiry="+row.id}>Review in Hospital CRM</Link>}
                </li>
              ))}
            </ul>
          )}
        </section>

        <nav aria-label="Inquiry pages" className="mt-4 flex justify-between gap-3">
          {page > 1 ? <Link className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium" href={`/admin/inquiries?${selectedType ? `type=${selectedType}&` : ""}page=${page - 1}`}>Previous</Link> : <span />}
          {nextPage && <Link className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium" href={`/admin/inquiries?${selectedType ? `type=${selectedType}&` : ""}page=${page + 1}`}>Next</Link>}
        </nav>
      </div>
    </AgencyShell>
  );
}
