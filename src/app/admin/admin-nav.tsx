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
    <nav aria-label="Admin navigation" className="flex flex-wrap gap-2 print:hidden">
      {links.map(({ href, label }) => (
        <Link key={href} href={destination(href)} aria-current={href === current ? "page" : undefined}
          className={`rounded-full px-3 py-1.5 text-sm font-medium ${href === current ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}>
          {label}
        </Link>
      ))}
      {hasAgencyAccess && <Alerts demo={demo} />}
    </nav>
  );
}
