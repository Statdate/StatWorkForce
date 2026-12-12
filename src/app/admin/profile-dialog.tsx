"use client";
import { useRef, type ReactNode } from "react";

export function ProfileDialog({ name, hint, children }: { name: string; hint: string; children: ReactNode }) {
  const modal = useRef<HTMLDialogElement>(null);
  return <>
    <span className="group relative inline-block">
      <button onClick={() => modal.current?.showModal()} className="cursor-pointer text-left font-semibold text-teal-900 underline decoration-teal-700/40 underline-offset-4">{name}</button>
      <span role="tooltip" className="pointer-events-none absolute top-full left-0 z-20 hidden w-56 -translate-x-2 whitespace-pre-line rounded-xl bg-slate-900 p-4 text-sm font-normal leading-6 text-white shadow-xl md:group-hover:block md:group-focus-within:block">{hint}</span>
    </span>
    <dialog ref={modal} aria-label={name} className="fixed inset-0 m-auto max-h-[88dvh] w-[92vw] max-w-xl rounded-2xl bg-white p-6 text-left text-slate-900 shadow-xl backdrop:bg-slate-900/50">
      <div className="sticky -top-6 z-10 -mx-6 mb-4 flex items-center bg-white px-6 py-3 justify-between gap-3"><h2 className="text-xl font-bold">{name}</h2><button onClick={() => modal.current?.close()} className="cursor-pointer rounded-lg bg-slate-100 px-3 py-2 text-sm">Close</button></div>
      {children}
    </dialog>
  </>;
}
