"use client";
const button="rounded-lg bg-[#8b1020] px-4 py-2 text-sm font-semibold text-white";
export function Print(){return <button className={button} onClick={()=>window.print()}>Print / Save PDF</button>}
