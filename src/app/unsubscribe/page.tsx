import Link from "next/link";
import { PortalFrame } from "../login/portal-frame";
import { UnsubscribeButton } from "./unsubscribe-button";

export const metadata = { title: "Stop email alerts | Stat Workforce", robots: { index: false }, referrer: "no-referrer" as const };

export default function Unsubscribe() {
  return <PortalFrame>
    <h1 className="text-3xl font-bold tracking-tight">Stop these job alerts?</h1>
    <p className="my-4 text-sm leading-6">This will stop the type of job alert you just received. Your other alerts and staff access will stay the same.</p>
    <UnsubscribeButton />
    <Link href="/worker" className="mt-6 text-sm font-semibold text-teal-900 underline">Manage all alerts in Assignments</Link>
  </PortalFrame>;
}
