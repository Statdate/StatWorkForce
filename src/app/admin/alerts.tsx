"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export function Alerts({ demo }: { demo: boolean }) {
  const router = useRouter(), path = usePathname();
  const [alerts, show] = useState({ live: "", demo: "" });
  useEffect(() => {
    let last: string | undefined, stopped = false;
    async function poll() {
      try {
        const response = await fetch("/api/agency/alerts", { cache: "no-store" });
        if (!response.ok || stopped) return;
        const data = await response.json();
        if (stopped) return;
        show({ live: data.live, demo: data.demo });
        if (last !== undefined && last !== data.stamp && (path === "/admin" || path === "/admin/staff")) router.refresh();
        last = data.stamp;
      } catch { /* Retry on the next poll. */ }
    }
    void poll();
    const timer = setInterval(poll, 20000);
    return () => { stopped = true; clearInterval(timer); };
  }, [path, router]);
  return <>
    {alerts.live && <Link aria-live="polite" className="mt-2 w-full rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-900" href="/admin">{alerts.live}</Link>}
    {demo && alerts.demo && <Link aria-live="polite" className="mt-2 w-full rounded-xl bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-950" href="/admin?mode=demo">{alerts.demo}</Link>}
  </>;
}
