import Link from "next/link";
import { OwnerSetupForm } from "./setup-form";

export const metadata = { title: "Set up agency owner | Stat Workforce" };

export default function OwnerSetupPage() {
  const enabled = Boolean(process.env.AGENCY_ADMIN_SETUP_SECRET && process.env.AGENCY_ADMIN_SETUP_SECRET.length >= 32 && process.env.AGENCY_ADMIN_EMAIL);
  return (
    <main className="flex flex-1 items-center justify-center bg-slate-50 px-5 py-12 text-slate-900">
      <section className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-7 shadow-sm sm:p-9">
        <Link href="/" className="text-sm font-semibold text-teal-800 underline">Stat Workforce</Link>
        <p className="mt-7 text-xs font-bold uppercase tracking-[0.15em] text-teal-800">Private account setup</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">Agency owner access</h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">This creates the separate Stat Workforce agency administrator account used for the hospital CRM. It does not change any hospital account.</p>
        {enabled ? <OwnerSetupForm /> : <p className="mt-6 rounded-lg bg-slate-100 p-4 text-sm text-slate-700">Owner setup is currently locked. The site administrator must enable the one-time setup first.</p>}
        <p className="mt-5 text-xs leading-5 text-slate-500">After setup, sign in with the agency email and the password you choose. Your owner badge number is SW-OWNER-001.</p>
      </section>
    </main>
  );
}
