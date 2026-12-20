"use client";
import {useState,type ReactNode} from "react";
export function StaffMobileMenu({children}:{children:ReactNode}){
  const [open,setOpen]=useState(false);
  return <div className="lg:hidden"><button type="button" aria-expanded={open} aria-controls="staff-mobile-menu" onClick={()=>setOpen(v=>!v)} className="rounded-lg border border-white/30 px-4 py-2 text-sm font-semibold">{open?"Close":"Menu ☰"}</button>
    {open&&<div id="staff-mobile-menu" onClick={()=>setOpen(false)} className="absolute inset-x-0 top-full max-h-[75dvh] overflow-auto bg-[#152c41] p-4 shadow-xl">{children}</div>}
  </div>;
}
