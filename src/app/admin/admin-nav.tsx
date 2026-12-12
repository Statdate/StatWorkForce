import { Alerts } from "./alerts";
import Link from "next/link";

const screens = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/action-center", label: "Action Center" },
  { href: "/admin/hospitals", label: "Hospital CRM" },
  { href: "/admin/hospital-overview", label: "Workforce units" },
  { href: "/admin/credentials", label: "Credentials" },
] as const;

export function AdminNav({ current, hasAgencyAccess = false, demo = false }: { current: string; hasAgencyAccess?: boolean; demo?: boolean }) {
  function destination(path: string) {
    if (!demo || !["/admin", "/admin/staff", "/admin/staff?tab=due"].includes(path)) return path;
    return path + (path.includes("?") ? "&" : "?") + "mode=demo";
  }
  const links = hasAgencyAccess
    ? [screens[0], screens[2], { href: "/admin/staff", label: "Agency staff" },
       { href: "/admin/staff?tab=due", label: "Expiring & tasks" },
       { href: "/admin/inquiries", label: "Website inquiries" }, screens[1], { href: "/admin/demo", label: "Demo logins" }]
    : [screens[0], ...screens.slice(3)];
  return (
    <nav aria-label="Admin navigation" className="grid grid-cols-2 gap-1.5 print:hidden sm:flex sm:flex-wrap sm:items-center">
      {links.map(({ href, label }) => (
        <Link key={href} href={destination(href)} aria-current={href === current ? "page" : undefined}
          className={`rounded-lg px-2 py-2.5 text-center text-[13px] font-semibold sm:px-3 sm:text-sm ${href === current ? "bg-[#13293e] text-white shadow-sm" : "bg-slate-50 text-slate-600 hover:bg-slate-100 sm:bg-transparent"}`}>
          {label}
        </Link>
      ))}
      {hasAgencyAccess && <div className="col-span-full grid w-full empty:hidden"><Alerts demo={demo} /></div>}
    </nav>
  );
}
