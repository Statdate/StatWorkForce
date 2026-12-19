import Link from "next/link";
import { PortalFrame } from "@/app/login/portal-frame";
import { ownerAccess } from "./access";
import { CodeForm, EmailForm, SetPasswordForm } from "./setup-form";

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
          <h1 className="text-3xl font-bold tracking-tight">Forgot your password?</h1>
          <p className="mt-3 text-sm leading-6 text-slate-600">
            Enter your agency email to receive a private reset link. It expires in 30 minutes.
          </p>
          <EmailForm />
          <details className="mt-6 border-t border-slate-200 pt-4 text-sm text-slate-600">
            <summary className="cursor-pointer font-medium">Use a backup owner code</summary>
            <CodeForm />
          </details>
        </>
      )}
      <Link href="/owner/login" className="mt-5 block text-sm font-semibold text-[#8b1020] underline underline-offset-4">
        Back to agency sign in
      </Link>
    </PortalFrame>
  );
}
