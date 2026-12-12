import Image from "next/image";
import logo from "@/app/(staffing)/stat-workforce-stacked-logo.png";
import type { ReactNode } from "react";
import Link from "next/link";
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
