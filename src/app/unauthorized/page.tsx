import Link from "next/link";

import { getApiUser } from "@/lib/dal";
import { dashboardPathFor } from "@/lib/auth";
import { logout } from "@/app/actions/auth";

export default async function UnauthorizedPage() {
  const user=await getApiUser();
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-2 bg-slate-50 px-4 text-center">
      <h1 className="text-xl font-semibold text-slate-900">Not authorized</h1>
      <p className="text-sm text-slate-500">
        You don&apos;t have access to view this page.
      </p>
      <Link href={user?dashboardPathFor(user.accountType):"/login"} className="mt-4 text-sm font-medium text-slate-900 underline">
        {user?"Back to my dashboard":"Sign in"}
      </Link>
      {user && <form action={logout}><button className="mt-3 rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700">Sign out</button></form>}
    </div>
  );
}
