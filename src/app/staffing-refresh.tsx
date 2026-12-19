"use client";
import {useRouter} from "next/navigation";
import {useEffect} from "react";

export function StaffingRefresh(){
  const router=useRouter();
  useEffect(()=>{
    const refresh=()=>{
      if(document.visibilityState==="visible"&&!document.querySelector("form:focus-within, dialog[open]"))router.refresh();
    };
    const timer=setInterval(refresh,30000);
    document.addEventListener("visibilitychange",refresh);
    return ()=>{clearInterval(timer);document.removeEventListener("visibilitychange",refresh);};
  },[router]);
  return null;
}
