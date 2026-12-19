"use client";

import { useActionState, useState } from "react";
import type { LoginAction, PublicPortal } from "@/lib/validation/auth";
import { inputClass, NewPasswordFields, PasswordField, submitClass } from "./fields";

type Props = { portal?: PublicPortal; action: LoginAction; skills?:boolean; credentials?:boolean; job?: string };

export function SignInForm({ action, portal, skills, credentials, job }: Props) {
  const [identifier, setIdentifier] = useState("");
  const [legacy,setLegacy]=useState(false);
  const [changing, setChanging] = useState(false);
  return <Credentials skills={skills} credentials={credentials} job={job} legacy={legacy} setLegacy={setLegacy} identifier={identifier} setIdentifier={setIdentifier} key={String(changing)} action={action} portal={portal} changing={changing} toggle={() => setChanging(!changing)} />;
}

function Credentials({ action, portal, skills, credentials, job, changing, toggle, identifier, setIdentifier, legacy, setLegacy }: Props & { legacy:boolean;setLegacy:(v:boolean)=>void; identifier: string; setIdentifier: (next: string) => void; changing: boolean; toggle: () => void }) {
  const [state, submit, pending] = useActionState(action, undefined);
  const label = portal === "hospital" ? "Hospital badge number" : portal === "staff" ? legacy?"Staff badge number":"Staff email" : "Agency email";

  return (
    <form action={submit} className="mt-6 space-y-5">
      {skills && <input type="hidden" name="view" value="skills"/>}
      {credentials && <input type="hidden" name="view" value="credentials"/>}
      {portal === "staff" && typeof job === "string" && <input type="hidden" name="job" value={job} />}
      {portal && <input type="hidden" name="loginType" value={portal} />}
      <input type="hidden" name="intent" value={changing ? "change" : "login"} />
      <div>
        <label htmlFor="identifier" className="block text-sm font-semibold">{label}</label>
        <input value={identifier} onChange={e=>setIdentifier(e.target.value)} id="identifier" name="identifier" type={portal==="hospital" || legacy ? "text" : "email"}
          required autoCapitalize="none" spellCheck={false} maxLength={254} autoComplete="username" className={inputClass} />
      </div>
      {portal==="staff" && <button type="button" className="block text-xs font-semibold text-teal-800 underline" onClick={()=>{setLegacy(!legacy);setIdentifier("");}}>{legacy?"Sign in with email":"Use an existing or demo badge"}</button>}
      <PasswordField name="password" label={changing ? "Current password" : "Password"} />
      {changing && <NewPasswordFields />}
      {state?.message && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{state.message}</p>}
      <button type="submit" disabled={pending} className={submitClass}>
        {pending ? "Please wait…" : changing ? "Change password and sign in" : "Sign in"}
      </button>
      <button type="button" disabled={pending} onClick={toggle}
        className="block text-sm font-semibold text-[#8b1020] underline underline-offset-4">
        {changing ? "Back to sign in" : "Change password"}
      </button>
    </form>
  );
}
