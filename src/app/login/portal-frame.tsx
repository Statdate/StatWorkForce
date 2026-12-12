import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import logo from "../(staffing)/stat-workforce-stacked-logo.png";
import recovery from "../(staffing)/hospital-team.webp";
// U.S. Navy photo by Deidre Smith, released via DVIDS as public domain.
// https://www.dvidshub.net/image/7881343/postanesthesia-care
import pacuNurse from "./pacu-nurse.webp";

export function PortalFrame({
  children,
  showPacuPhoto = false,
}: {
  children: ReactNode;
  showPacuPhoto?: boolean;
}) {
  return (
    <main className="grid min-h-dvh flex-1 place-items-center bg-[#eef2f5] text-[#102233] [color-scheme:light] [font-family:var(--font-geist-sans),Arial,sans-serif] sm:p-7">
      <div className="grid w-full max-w-[1056px] overflow-hidden bg-white sm:rounded-3xl sm:border sm:border-slate-200 sm:shadow-[0_24px_62px_-34px_#0f263a59] md:grid-cols-[0.94fr_1fr]">
        <div className="relative hidden overflow-hidden bg-slate-100 md:block">
          {showPacuPhoto ? (
            <>
              <Image
                src={pacuNurse}
                alt=""
                fill
                fetchPriority="high"
                sizes="(min-width: 1112px) 511px, calc((100vw - 58px) * 0.4845)"
                className="object-cover object-center"
              />
              <p className="absolute inset-x-0 bottom-0 bg-slate-950/80 px-3 py-2 text-xs text-white">
                U.S. Navy photo by Deidre Smith. The appearance of U.S. Department of War (DoW) visual information does not imply or constitute DoW endorsement.
              </p>
            </>
          ) : (
            <Image src={recovery} alt="" fill preload sizes="(max-width: 767px) 1px, 510px"
              className="object-cover object-[97%_center]" />
          )}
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
