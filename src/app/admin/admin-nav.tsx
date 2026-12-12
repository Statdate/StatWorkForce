import Link from "next/link";

const screens = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/action-center", label: "Action Center" },
  { href: "/admin/hospitals", label: "Hospital CRM" },
  { href: "/admin/hospital-overview", label: "Workforce units" },
  { href: "/admin/credentials", label: "Credentials" },
] as const;

export function AdminNav({ current, hasAgencyAccess = false }: { current: string; hasAgencyAccess?: boolean }) {
  const links = hasAgencyAccess
    ? [...screens.slice(0, 3), { href: "/admin/inquiries", label: "Website inquiries" },
       ...screens.slice(3), { href: "/owner/login", label: "Account" }]
    : [screens[0], ...screens.slice(3)];
  return (
    <nav aria-label="Admin navigation" className="flex flex-wrap gap-2 print:hidden">
      {links.map(({ href, label }) => (
        <Link key={href} href={href} aria-current={href === current ? "page" : undefined}
          className={`rounded-full px-3 py-1.5 text-sm font-medium ${href === current ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}>
          {label}
        </Link>
      ))}
    </nav>
  );
}
