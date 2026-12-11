import Link from "next/link";

const screens = [
  { href: "/admin", label: "Staffing board" },
  { href: "/admin/hospital-overview", label: "Hospital overview" },
  { href: "/admin/credentials", label: "Credentials" },
] as const;

export function AdminNav({ current }: { current: (typeof screens)[number]["href"] }) {
  return (
    <nav aria-label="Admin navigation" className="flex flex-wrap gap-2 print:hidden">
      {screens.map(({ href, label }) => (
        <Link key={href} href={href} aria-current={href === current ? "page" : undefined}
          className={`rounded-full px-3 py-1.5 text-sm font-medium ${href === current ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}>
          {label}
        </Link>
      ))}
    </nav>
  );
}
