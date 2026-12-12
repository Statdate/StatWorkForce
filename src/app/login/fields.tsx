"use client";

import { useState } from "react";

export const inputClass = "mt-1.5 block min-h-12 w-full rounded-lg border border-slate-400 bg-white px-3.5 py-2 text-base text-slate-900 outline-none focus:border-[#152e44] focus:ring-2 focus:ring-[#152e44]/25";
export const submitClass = "min-h-12 w-full rounded-lg bg-[#900e1d] px-4 py-3 font-semibold text-white transition hover:bg-[#730b18] disabled:opacity-60";

export function PasswordField({ name, label }: { name: "password" | "newPassword" | "confirmation"; label: string }) {
  const [visible, setVisible] = useState(false);
  const current = name === "password";

  return (
    <div>
      <label htmlFor={name} className="block text-sm font-semibold">{label}</label>
      <div className="relative">
        <input id={name} name={name} type={visible ? "text" : "password"} required
          minLength={current ? 1 : 14} maxLength={current ? 256 : 72}
          autoComplete={current ? "current-password" : "new-password"} spellCheck={false} autoCapitalize="none"
          aria-describedby={current ? undefined : "password-hint"} className={inputClass + " pr-20"} />
        <button type="button" aria-controls={name} aria-label={(visible ? "Hide " : "Show ") + label.toLowerCase()}
          onClick={() => setVisible(!visible)}
          className="absolute inset-y-1 right-1 rounded-md px-3 text-sm font-semibold text-[#8b1020] hover:bg-red-50">
          {visible ? "Hide" : "Show"}
        </button>
      </div>
    </div>
  );
}

export function NewPasswordFields() {
  return (
    <>
      <div>
        <PasswordField name="newPassword" label="New password" />
        <p id="password-hint" className="mt-1.5 text-xs leading-5 text-slate-600">Use at least 14 characters.</p>
      </div>
      <PasswordField name="confirmation" label="Confirm new password" />
    </>
  );
}
