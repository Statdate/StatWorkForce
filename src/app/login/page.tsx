"use client";

import Image from "next/image";
import Link from "next/link";
import { useActionState, useState } from "react";
import { login } from "@/app/actions/auth";
import corridor from "../(staffing)/surgical-corridor.webp";

const inputStyle = "mt-2 h-12 w-full rounded-lg border border-[#aabdc5] bg-white px-3.5 text-base text-[#0c2238] caret-[#086b64] outline-none focus:border-[#086b64] focus:ring-2 focus:ring-[#086b64] aria-invalid:border-red-700";
const focusStyle = "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#086b64]";

export default function LoginPage() {
  const [state, action, pending] = useActionState(login, undefined);
  const [showPassword, setShowPassword] = useState(false);
  const [loginType, setLoginType] = useState<"agency" | "staff">("staff");
  const identifierError = state?.errors?.identifier?.[0];
  const passwordError = state?.errors?.password?.[0];

  return (
    <main className="grid min-h-dvh flex-1 place-items-center bg-[#edf6f5] text-[#0c2238] [color-scheme:light] [font-family:var(--font-geist-sans),Arial,sans-serif] sm:p-8 lg:p-12">
      <div className="grid w-full max-w-5xl overflow-hidden bg-white sm:rounded-3xl sm:border sm:border-[#dce6e7] sm:shadow-[0_24px_60px_-38px_#23475266] md:grid-cols-[0.85fr_1fr]">
        <div className="relative isolate flex min-h-28 flex-col justify-between gap-8 overflow-hidden bg-[#0c2238] px-6 py-7 text-white sm:px-9 md:min-h-[560px] md:p-10">
          <Image
            src={corridor}
            alt=""
            fill
            preload
            sizes="(max-width: 767px) 100vw, 470px"
            className="-z-20 object-cover object-[center_38%] md:object-[65%_center]"
          />
          <div className="absolute inset-0 -z-10 bg-gradient-to-br from-[#0c2238] via-[#0c2238]/60 to-[#0c2238]/25 md:bg-gradient-to-b md:from-[#0c2238] md:via-[#0c2238]/25 md:to-[#0c2238]/95" />
          <Link href="/" aria-label="Stat Workforce home" className="inline-flex w-fit items-center gap-3 rounded-sm text-[15px] font-extrabold tracking-tight focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#9adbd2]">
            <span aria-hidden="true" className="grid size-9 place-items-center rounded-lg bg-[#d7efec] text-lg text-[#0c2238]">✚</span>
            <span>STAT <span className="text-[#a9e3db]">WORKFORCE</span></span>
          </Link>
          <p className="hidden text-xl font-medium tracking-tight md:block">Scheduling, time off,<br />and credentials in one place.</p>
        </div>

        <div className="flex flex-col justify-center px-6 py-9 sm:px-10 sm:py-12 lg:px-14">
          <p className="mb-2 text-xs font-bold tracking-[0.14em] text-[#086b64] uppercase">Secure portal</p>
          <h1 className="text-4xl font-bold tracking-[-0.055em] sm:text-[2.75rem]">Sign in.</h1>
          <p className="mt-3 text-[15px] leading-relaxed text-[#465a68]">Choose the account you use to access Stat Workforce.</p>

          <div className="mt-7 grid grid-cols-2 rounded-xl bg-[#edf6f5] p-1" role="group" aria-label="Choose sign-in portal">
            <button type="button" aria-pressed={loginType === "staff"} onClick={() => setLoginType("staff")} className={`min-h-11 rounded-lg px-3 text-sm font-semibold transition ${loginType === "staff" ? "bg-white text-[#0c2238] shadow-sm" : "text-[#536975] hover:text-[#0c2238]"}`}>
              Hospital / staff
            </button>
            <button type="button" aria-pressed={loginType === "agency"} onClick={() => setLoginType("agency")} className={`min-h-11 rounded-lg px-3 text-sm font-semibold transition ${loginType === "agency" ? "bg-white text-[#0c2238] shadow-sm" : "text-[#536975] hover:text-[#0c2238]"}`}>
              Agency admin
            </button>
          </div>
          <p className="mt-3 min-h-10 text-sm leading-5 text-[#536975]">
            {loginType === "agency"
              ? "For Stat Workforce owner access to hospital leads and follow-ups."
              : "For hospital administrators, managers, and workforce members."}
          </p>

          <form action={action} className="mt-3 space-y-5">
            <input type="hidden" name="loginType" value={loginType} />
            <div>
              <label htmlFor="identifier" className="block text-sm font-semibold">{loginType === "agency" ? "Agency email" : "Hospital badge number"}</label>
              <input
                id="identifier"
                name="identifier"
                type={loginType === "agency" ? "email" : "text"}
                inputMode={loginType === "agency" ? "email" : "text"}
                placeholder={loginType === "agency" ? "name@company.com" : "Enter your badge number"}
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                key={loginType}
                className={inputStyle}
                aria-invalid={identifierError ? true : undefined}
                aria-describedby={identifierError ? "identifier-error" : undefined}
              />
              {identifierError && <p id="identifier-error" role="alert" className="mt-2 text-sm text-red-700">{identifierError}</p>}
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-semibold">Password</label>
              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  autoCapitalize="none"
                  spellCheck={false}
                  className={`${inputStyle} pr-20`}
                  aria-invalid={passwordError ? true : undefined}
                  aria-describedby={passwordError ? "password-error" : undefined}
                />
                <button
                  type="button"
                  aria-controls="password"
                  onClick={() => setShowPassword((visible) => !visible)}
                  className={`${focusStyle} absolute right-1.5 bottom-1.5 inline-flex h-9 items-center rounded-md px-3 text-sm font-bold text-[#086b64] hover:bg-[#edf6f5]`}
                >
                  {showPassword ? "Hide" : "Show"}<span className="sr-only"> password</span>
                </button>
              </div>
              {passwordError && <p id="password-error" role="alert" className="mt-2 text-sm text-red-700">{passwordError}</p>}
            </div>

            {state?.message && <p role="alert" className="rounded-lg bg-red-50 px-3.5 py-2.5 text-sm text-red-800">{state.message}</p>}

            <button type="submit" disabled={pending} className={`${focusStyle} flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#086b64] px-4 py-3 text-base font-semibold text-white hover:bg-[#07564f] disabled:opacity-70`}>
              {pending ? "Signing in…" : "Sign in"} <span aria-hidden="true">→</span>
            </button>
          </form>

          <p className="mt-6 border-t border-[#dce6e7] pt-5 text-sm leading-relaxed text-[#465a68]">On a shared computer, sign out when you’re done.</p>
        </div>
      </div>
    </main>
  );
}
