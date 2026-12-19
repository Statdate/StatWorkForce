"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export function Alerts({ demo }: { demo: boolean }) {
  const router = useRouter(), path = usePathname();
  const [stale, setStale] = useState(false);
  const [alerts, show] = useState({ live: "", demo: "" });
  useEffect(() => {
    let last: string | undefined, stopped = false;
    async function poll() {
      try {
        const response = await fetch(demo?"/api/agency/alerts?mode=demo":"/api/agency/alerts", { cache: "no-store" });
        if (stopped) return;
        if (response.status === 401 || response.status === 403) { router.refresh(); return; }
        if (!response.ok) throw Error();
        const data = await response.json();
        if (stopped) return;
        setStale(false);
        show({ live: data.live, demo: data.demo });
        if (last !== undefined && last !== data.stamp && (path === "/admin" || path === "/admin/staff" || path.startsWith("/admin/staff/"))) router.refresh();
        last = data.stamp;
      } catch { if (!stopped) setStale(true); }
    }
    void poll();
    const timer = setInterval(poll, 20000);
    return () => { stopped = true; clearInterval(timer); };
  }, [path, router, demo]);
  return <>
    {stale && <p role="alert" className="w-full rounded-lg bg-amber-50 p-3 text-sm text-amber-950">Updates paused. Checking again in 20 seconds.</p>}
    {path==="/admin" && <span className="sr-only" aria-live="polite">{demo?alerts.demo:alerts.live}</span>}
    {path!=="/admin" && !demo && alerts.live && <Link aria-live="polite" className="mt-2 w-full rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-900" href="/admin">{alerts.live}</Link>}
    {path!=="/admin" && demo && alerts.demo && <Link aria-live="polite" className="mt-2 w-full rounded-xl bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-950" href="/admin?mode=demo">{alerts.demo}</Link>}
  </>;
}
