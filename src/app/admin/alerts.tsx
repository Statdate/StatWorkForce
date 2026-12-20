"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export function Alerts() {
  const router = useRouter(), path = usePathname();
  const [stale, setStale] = useState(false);
  const [approval,setApproval]=useState<{id:string;started:boolean;name:string;facility:string;count:number}|null>(null);
  const [alerts, show] = useState("");
  useEffect(() => {
    let last: string | undefined, stopped = false;
    async function poll() {
      try {
        const response = await fetch("/api/agency/alerts", { cache: "no-store" });
        if (stopped) return;
        if (response.status === 401 || response.status === 403) { router.refresh(); return; }
        if (!response.ok) throw Error();
        const data = await response.json();
        if (stopped) return;
        setStale(false);
        show(data.live);
        setApproval(data.approval??null);
        if (last !== undefined && last !== data.stamp && (path === "/admin" || path === "/admin/staff" || path.startsWith("/admin/staff/"))) router.refresh();
        last = data.stamp;
      } catch { if (!stopped) setStale(true); }
    }
    void poll();
    const timer = setInterval(poll, 20000);
    window.addEventListener("focus",poll);
    return () => { stopped = true; clearInterval(timer);window.removeEventListener("focus",poll); };
  }, [path, router]);
  return <>
    {approval&&!stale&&<Link prefetch={false} aria-live="polite"
      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950"
      href={"/admin?edit="+encodeURIComponent(approval.id)+"#request-"+encodeURIComponent(approval.id)}>
      <span><strong>{approval.started?"Remaining hours":"Volunteer awaiting approval"}</strong> · {approval.name} · {approval.facility}
        {approval.count>1?" · +"+(approval.count-1)+" more":""}</span>
      <span className="font-bold underline">Review request ›</span>
    </Link>}
    {stale && <p role="alert" className="w-full rounded-lg bg-amber-50 p-3 text-sm text-amber-950">Updates paused. Checking again in 20 seconds.</p>}
    {path==="/admin" && <span className="sr-only" aria-live="polite">{alerts}</span>}
    {path!=="/admin" && alerts && <Link aria-live="polite" className="mt-2 w-full rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-900" href="/admin">{alerts}</Link>}
  </>;
}
