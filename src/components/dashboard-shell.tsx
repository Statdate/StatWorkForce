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
    <div className="min-h-screen bg-[#f4f7fa] text-[#12253a] [color-scheme:light] [font-family:var(--font-geist-sans),Arial,sans-serif]">
      <header className="border-b border-slate-200 bg-white print:hidden">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link href="/" className="font-semibold text-slate-900">
              <Image src={logo} alt="Stat Workforce" unoptimized className="h-auto w-32 min-w-24" />
            </Link>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium uppercase tracking-wide text-slate-500">
              {roleLabel}
            </span>
          </div>
          <div className="flex items-center gap-4">
            <span className="hidden text-sm text-slate-600 sm:inline">{userName}</span>
            <form action={logout}>
              <button
                type="submit"
                className="cursor-pointer whitespace-nowrap text-sm font-medium text-slate-500 hover:text-slate-900"
              >
                Sign out
              </button>
            </form>
          </div>
        </div>
        {nav && <div className="mx-auto max-w-6xl px-6 pb-3">{nav}</div>}
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">{children}</main>
    </div>
  );
}
