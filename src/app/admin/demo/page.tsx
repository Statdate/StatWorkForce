import Link from "next/link";
import { requireAgencyAdmin } from "@/lib/dal";
import { DashboardShell } from "@/components/dashboard-shell";
import { AdminNav } from "../admin-nav";
import { AccessForm } from "../access-form";

export default async function Examples() {
  const user = await requireAgencyAdmin();
  return <DashboardShell roleLabel="Agency" userName={user.firstName} nav={<AdminNav current="/admin/demo" hasAgencyAccess demo />}>
    <div className="rounded-2xl border border-slate-200 bg-white p-6">
      <h1 className="text-2xl font-bold">Demo logins</h1>
      <p className="my-3 max-w-2xl text-sm leading-6">Select Show demo logins to set up or view a sample nurse and three example hospitals. These accounts share only demo activity. Use fictional data only.</p>
      <AccessForm kind="demo" />
      <div className="mt-5 flex flex-wrap gap-5 text-sm font-semibold text-teal-800 underline">
        <Link href="/login" target="_blank">Hospital and staff sign-in</Link>
        <Link href="/admin?mode=demo">Demo requests</Link>
        <Link href="/admin/staff?mode=demo">Demo staff</Link>
      </div>
    </div>
  </DashboardShell>;
}
