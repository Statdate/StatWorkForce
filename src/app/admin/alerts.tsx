"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export function Alerts() {
  const router = useRouter(), path = usePathname();
  const [alert, show] = useState("");
  useEffect(() => {
    let last: string | undefined, stopped = false;
    async function poll() {
      try {
        const response = await fetch("/api/agency/alerts", { cache: "no-store" });
        if (!response.ok || stopped) return;
        const data = await response.json();
        if (stopped) return;
        show(data.count ? data.count + " new · " + data.summary : "");
        if (last !== undefined && last !== data.stamp && path === "/admin") router.refresh();
        last = data.stamp;
      } catch { /* Retry on the next poll. */ }
    }
    void poll();
    const timer = setInterval(poll, 20000);
    return () => { stopped = true; clearInterval(timer); };
  }, [path, router]);
  return <div role="status" className={alert ? "mt-2 w-full rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-900" : "hidden"}>
    <Link href="/admin">{alert}</Link>
  </div>;
}
