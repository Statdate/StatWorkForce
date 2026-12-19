"use client";

import {ForgotStaff} from "./recover-staff/forms";
import Link from "next/link";
import { useState } from "react";
import { login } from "@/app/actions/auth";
import type { PublicPortal } from "@/lib/validation/auth";
import { SignInForm } from "./sign-in-form";

export function PublicSignIn({initial="hospital", job, credentials,skills}:{skills?:boolean; credentials?:boolean; initial?:PublicPortal; job?:string}) {
  const [portal, setPortal] = useState<PublicPortal>(initial);

  return (
    <>
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Sign in</h1>
      <div className="mt-6 grid grid-cols-2 rounded-xl bg-slate-100 p-1" role="group" aria-label="Choose your portal">
        {(["hospital", "staff"] as const).map((option) => (
          <button type="button" key={option} aria-pressed={portal === option} onClick={() => setPortal(option)}
            className="min-h-11 rounded-lg px-3 text-sm font-semibold text-slate-600 transition hover:text-slate-900 aria-pressed:bg-white aria-pressed:text-[#8b1020] aria-pressed:shadow-sm">
            {option === "hospital" ? "Hospitals" : "Staff"}
          </button>
        ))}
      </div>
      <p className="mt-3 text-sm text-slate-600">
        {portal === "hospital" ? "Request staff and track coverage for your hospital." : "Find registry shifts, explore travel contracts and share availability."}
      </p>
      <SignInForm skills={skills} credentials={credentials} key={portal} portal={portal} action={login} job={job} />
      {portal==="staff"?<ForgotStaff/>:
      <details className="mt-5 text-sm leading-6 text-slate-600">
        <summary className="w-fit cursor-pointer font-medium underline underline-offset-4">Forgot your password?</summary>
        <p className="mt-2">
          Contact your hospital’s account administrator or{" "}
          <a className="font-semibold text-[#8b1020] underline" href="mailto:support@statworkforce.com?subject=Portal%20access">email Stat Workforce support</a>.
          {" "}Include your name and facility. Never email a password.
        </p>
      </details>}
      {portal==="staff" && <Link href="/nurses#signup" className="mt-5 block rounded-xl bg-teal-50 p-3 text-center text-sm font-semibold text-teal-900">New here? Sign up for work opportunities →</Link>}

    </>
  );
}
