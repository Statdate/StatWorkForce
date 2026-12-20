import Link from "next/link";
import { PortalFrame } from "@/app/login/portal-frame";
import { SignInForm } from "@/app/login/sign-in-form";
import { ownerLogin } from "./actions";

export const metadata = { title: "Agency sign in | Stat Workforce" };

export default async function OwnerLoginPage({searchParams}:{searchParams:Promise<{view?:string;edit?:string}>}) {
  const query=await searchParams;
  return (
    <PortalFrame>
      <h1 className="text-3xl font-bold tracking-tight">Agency admin</h1>
      <p className="mt-2 text-sm leading-6 text-slate-600">Sign in to manage the hospital CRM and inquiries.</p>
      <SignInForm job={query.edit} credentials={query.view==="credentials"} action={ownerLogin} />
      <Link href="/owner/setup" prefetch={false} className="mt-5 block text-sm font-semibold text-[#8b1020] underline underline-offset-4">
        Forgot your password?
      </Link>
    </PortalFrame>
  );
}
