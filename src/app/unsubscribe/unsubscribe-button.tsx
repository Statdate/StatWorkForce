"use client";

import { useState, useTransition } from "react";
import { unsubscribe } from "./actions";

export function UnsubscribeButton() {
  const [message, setMessage] = useState("");
  const [pending, run] = useTransition();
  return <>
    {!message && <button className="rounded-xl bg-[#8b1020] px-4 py-3 font-bold text-white" disabled={pending}
      onClick={() => run(async () => setMessage(await unsubscribe(location.hash.slice(1))))}>
      {pending ? "Updating…" : "Unsubscribe"}
    </button>}
    {message && <p role="status" className="rounded-xl bg-slate-100 p-4 text-sm">{message}</p>}
  </>;
}
