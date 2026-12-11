import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { findEligibleAdmin, readAdminResetGrant } from "@/lib/admin-reset";
import { ResetForm } from "./reset-form";

export const metadata: Metadata = {
  title: "Reset admin password | Stat Workforce",
  robots: { index: false, follow: false },
};

export default async function AdminResetPage() {
  await connection();
  const grant = readAdminResetGrant();
  const activeReset = grant && await findEligibleAdmin(grant);

  return (
    <main className="grid min-h-dvh place-items-center bg-slate-100 px-4 py-8 text-slate-900 [color-scheme:light]">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-9">
        <h1 className="text-3xl font-bold tracking-tight">Reset admin password</h1>
        {activeReset ? (
          <>
            <p className="mt-3 text-slate-700">Enter your one-time recovery code and choose a new password.</p>
            <ResetForm />
          </>
        ) : <p className="mt-3 text-slate-700">There is no active admin password reset.</p>}
        <Link href="/login" className="mt-6 inline-block text-sm font-semibold text-teal-800 underline underline-offset-4">Back to Systems login</Link>
      </section>
    </main>
  );
}
