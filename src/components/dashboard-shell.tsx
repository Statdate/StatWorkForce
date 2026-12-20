import Image from "next/image";
import logo from "@/app/(staffing)/stat-workforce-stacked-logo.png";
import type { ReactNode } from "react";
import Link from "next/link";
import { StaffMobileMenu } from "./staff-mobile-menu";
import { logout } from "@/app/actions/auth";

export function DashboardShell({
  roleLabel,
  userName,
  nav,
  children,
}: {
  roleLabel: string;
  userName: string;
  nav?: ReactNode;
  children: ReactNode;
}) {
  if(roleLabel==="Agency staff")return <div className="min-h-dvh bg-[#f3f6fa] text-[#12253a] [color-scheme:light] [font-family:var(--font-geist-sans),Arial,sans-serif] lg:grid lg:grid-cols-[225px_minmax(0,1fr)] print:block">
    <aside className="relative z-20 bg-[#152c41] text-white lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:overflow-y-auto print:hidden">
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3 lg:px-5 lg:py-5">
        <Link href="/worker" aria-label="Stat Workforce employee home" className="rounded-lg bg-white px-3 py-2"><Image src={logo} alt="Stat Workforce" unoptimized className="h-auto w-28"/></Link>
        <StaffMobileMenu>{nav}</StaffMobileMenu>
      </div>
      <div className="hidden px-3 py-4 lg:block">{nav}</div>
      <p className="mt-auto hidden border-t border-white/10 px-5 py-4 text-xs text-slate-300 lg:block">Stat Workforce LLC · Employee portal</p>
    </aside>
    <div className="min-w-0">
      <header className="flex min-h-16 flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-3 sm:px-7 print:hidden">
        <div><p className="text-xs font-semibold text-[#8b1020]">Employee portal</p><p className="font-bold text-slate-800">{userName}</p></div>
        <div className="flex items-center gap-3 text-sm">
          <Link href="/worker/notifications" className="min-h-10 rounded-lg border border-slate-200 p-2 font-semibold text-teal-800" aria-label="View alerts"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="1.8" strokeLinecap="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 7h18s-3 0-3-7M10 20h4"/></svg></Link>
          <form action={logout}><button className="rounded-lg border border-slate-200 px-3 py-2 font-semibold text-slate-600 hover:bg-slate-50">Sign out</button></form>
        </div>
      </header>
      <nav aria-label="Employee quick access" className="grid grid-cols-4 gap-1 border-b border-slate-200 bg-white px-2 py-2 text-center text-xs font-semibold text-teal-800 lg:hidden print:hidden">
        <Link href="/worker" className="rounded-md px-1 py-2 hover:bg-slate-100">Home</Link>
        <Link href="/worker/portal/jobs" className="rounded-md px-1 py-2 hover:bg-slate-100">Jobs</Link>
        <Link href="/worker/timecards" className="rounded-md px-1 py-2 hover:bg-slate-100">Timecards</Link>
        <Link href="/worker/profile" className="rounded-md px-1 py-2 hover:bg-slate-100">Profile</Link>
      </nav>
      <main className="mx-auto w-full min-w-0 max-w-[1400px] px-4 py-5 sm:px-7 sm:py-7 xl:px-10 print:p-0">{children}</main>
    </div>
  </div>;
  return (
    <div className="min-h-screen bg-[#f3f6fa] text-[#12253a] [color-scheme:light] [font-family:var(--font-geist-sans),Arial,sans-serif]">
      <header className="border-t-[3px] border-b border-t-[#8b1020] border-b-slate-200 bg-white shadow-[0_2px_12px_#12374b05] print:hidden">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link href="/" className="font-semibold text-slate-900">
              <Image src={logo} alt="Stat Workforce" unoptimized className="h-auto w-32 min-w-24" />
            </Link>
            <span className="rounded-full bg-teal-50 px-2.5 py-1 text-center text-[11px] font-bold uppercase tracking-wide text-teal-800">
              {roleLabel}
            </span>
          </div>
          <div className="flex items-center gap-4">
            <span className="hidden text-sm text-slate-600 sm:inline">{userName}</span>
            <form action={logout}>
              <button
                type="submit"
                className="cursor-pointer whitespace-nowrap rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
              >
                Sign out
              </button>
            </form>
          </div>
        </div>
        {nav && <div className="mx-auto max-w-6xl px-4 pb-3 sm:px-6">{nav}</div>}
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">{children}</main>
    </div>
  );
}
