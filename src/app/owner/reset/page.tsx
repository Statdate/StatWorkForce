import Link from "next/link";
import { PortalFrame } from "@/app/login/portal-frame";
import { ResetLink } from "./reset-link";

export const metadata = { title: "Agency password reset | Stat Workforce", referrer: "no-referrer" as const };

export default function ResetPage() {
  return (
    <PortalFrame>
      <h1 className="text-3xl font-bold tracking-tight">Agency password reset</h1>
      <ResetLink />
      <Link href="/owner/setup" prefetch={false} className="mt-5 text-sm font-semibold text-[#8b1020] underline">
        Request a new reset link
      </Link>
    </PortalFrame>
  );
}
