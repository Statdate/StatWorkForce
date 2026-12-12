import Link from "next/link";
import { PortalFrame } from "@/app/login/portal-frame";
import { ownerAccess } from "./access";
import { CodeForm, SetPasswordForm } from "./setup-form";

export const metadata = { title: "Agency password | Stat Workforce" };

export default async function OwnerSetupPage() {
  const access = await ownerAccess();
  return (
    <PortalFrame>
      {access ? (
        <>
          <h1 className="text-3xl font-bold tracking-tight">
            {access.current ? "Reset your password" : "Create your password"}
          </h1>
          <p className="mt-3 text-sm text-slate-600">Agency admin · {access.email}</p>
          <SetPasswordForm email={access.email} />
        </>
      ) : (
        <>
          <h1 className="text-3xl font-bold tracking-tight">Set or reset your password</h1>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            Enter your one-time owner code. It expires after 30 minutes.
          </p>
          <CodeForm />
          <details className="mt-5 text-sm leading-6 text-slate-600">
            <summary className="w-fit cursor-pointer font-medium underline underline-offset-4">How do I get a code?</summary>
            <p className="mt-2">Open the Stat Workforce service in Render, choose Shell and run <code className="whitespace-nowrap font-semibold">npm run owner:code</code>. Copy the code here. Keep it private.</p>
          </details>
        </>
      )}
      <Link href="/owner/login" className="mt-5 block text-sm font-semibold text-[#8b1020] underline underline-offset-4">
        Back to agency sign in
      </Link>
    </PortalFrame>
  );
}
