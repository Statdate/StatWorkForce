import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import logo from "../(staffing)/stat-workforce-stacked-logo.png";
import recovery from "../(staffing)/hospital-team.webp";
import corridor from "../(staffing)/surgical-corridor.webp";

export function PortalFrame({
  children,
  showLoginPhoto = false,
}: {
  children: ReactNode;
  showLoginPhoto?: boolean;
}) {
  return (
    <main className="grid min-h-dvh flex-1 place-items-center bg-[#eef2f5] text-[#102233] [color-scheme:light] [font-family:var(--font-geist-sans),Arial,sans-serif] sm:p-7">
      <div className="grid w-full max-w-[1056px] overflow-hidden bg-white sm:rounded-3xl sm:border sm:border-slate-200 sm:shadow-[0_24px_62px_-34px_#0f263a59] md:grid-cols-[0.94fr_1fr]">
        <div className="relative hidden overflow-hidden bg-slate-100 md:block">
          <Image
            src={showLoginPhoto ? corridor : recovery}
            alt=""
            fill
            preload
            sizes="(max-width: 767px) 1px, 510px"
            className="object-cover object-[97%_center]"
          />
        </div>
        <div className="flex min-h-dvh flex-col justify-center px-6 py-10 sm:min-h-[620px] sm:px-12 lg:px-16">
          <Link href="/" aria-label="Stat Workforce home" className="mb-8 inline-block w-fit rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4">
            <Image src={logo} alt="Stat Workforce" unoptimized className="h-auto w-40" />
          </Link>
          {children}
        </div>
      </div>
    </main>
  );
}
