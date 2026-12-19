import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { logout } from "../actions/auth";
import logo from "../(staffing)/stat-workforce-stacked-logo.png";
import { Alerts } from "./alerts";

const sections = [
  ["/admin", "Overview", "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z"],
  ["/admin/hospitals", "Hospital CRM", "M5 21V3h14v18M2 21h20M12 6v6M9 9h6M10 21v-5h4v5"],
  ["/admin/staff", "Agency staff", "M14 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M3 21v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2M17 5a4 4 0 0 1 0 7M19 15q3 1 3 6"],
  ["/admin/staff?tab=due", "Expiring & tasks", "M8 5H4v16h16V5h-4M8 3h8v4H8zM8 14l3 3 5-6"],
  ["/admin/inquiries", "Inquiries", "M3 5h18v14H3zM3 6l9 7 9-7"],
  ["/admin/action-center", "Follow-ups", "M3 5h18v16H3zM7 3v4M17 3v4M3 10h18M7 15l3 3 6-6"],
  ["/admin/demo", "Demo logins", "M3 4h18v13H3zM8 21h8M12 17v4M10 8l5 3-5 3z"],
];

type Props = { current: string; demo?: boolean; name: string; children: ReactNode };

export function AgencyShell({ current, demo = false, name, children }: Props) {
  const links = <nav aria-label="Admin navigation" className="grid grid-cols-2 gap-1 lg:grid-cols-1">
    {sections.map(([path,label,icon]) => {
      const href = demo && (path === "/admin" || path.startsWith("/admin/staff"))
        ? path + (path.includes("?") ? "&" : "?") + "mode=demo" : path;
      return <Link key={path} href={href} aria-current={path === current ? "page" : undefined}
        className="flex min-h-11 items-center gap-2 rounded-lg px-2 text-[13px] font-medium text-slate-600 transition-colors hover:bg-slate-100 aria-[current=page]:bg-[#12293e] aria-[current=page]:text-white lg:gap-3 lg:px-3 lg:text-sm lg:last:mt-5">
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d={icon}/></svg>
        {label}
      </Link>;
    })}
  </nav>;
  return <div className="min-h-dvh bg-[#f5f7fa] text-[#12293e] [color-scheme:light] [font-family:var(--font-geist-sans),Arial,sans-serif] lg:grid lg:grid-cols-[218px_minmax(0,1fr)] print:block">
    <header className="border-b border-slate-200 bg-white px-4 lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:overflow-y-auto lg:border-r lg:border-b-0 print:hidden">
      <div className="flex items-center justify-between gap-2 py-3 lg:py-7 lg:pl-3">
        <Link href="/" aria-label="Stat Workforce home"><Image src={logo} alt="Stat Workforce" unoptimized className="h-auto w-24 lg:w-32"/></Link>
        <details className="group lg:hidden">
          <summary aria-label="Menu" className="cursor-pointer list-none rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold group-open:bg-slate-100">Menu ☰</summary>
          <div className="absolute inset-x-0 top-[70px] z-40 border-y border-slate-200 bg-white p-3 shadow-xl">{links}</div>
        </details>
      </div>
      <div className="hidden lg:block">{links}</div>
      <div className="flex items-center justify-between border-t border-slate-100 py-2 text-xs text-slate-600 lg:mt-auto lg:flex-col lg:items-start lg:gap-1 lg:px-3 lg:py-5">
        <span><strong className="text-slate-900">{name}</strong> · Agency admin</span>
        <form action={logout}><button className="cursor-pointer py-1.5 font-semibold text-[#8b1020] hover:underline">Sign out</button></form>
      </div>
    </header>
    <main className="mx-auto w-full min-w-0 max-w-[1280px] px-4 py-5 [overflow-wrap:anywhere] sm:p-7 xl:p-10 [&_summary]:cursor-pointer [&_button:enabled]:cursor-pointer">
      <div className="mb-4 grid empty:hidden"><Alerts demo={demo}/></div>
      {children}
    </main>
  </div>;
}
