import Image from "next/image";
import logo from "../(staffing)/stat-workforce-stacked-logo.png";
import {IntakeForm} from "./intake-form";

export const metadata={title:"Hospital profile | Stat Workforce",robots:{index:false,follow:false},referrer:"no-referrer" as const};
export default function Page(){
  return <main className="min-h-screen bg-slate-100 px-4 py-8 text-slate-900 [color-scheme:light]">
    <div className="mx-auto max-w-3xl">
      <Image src={logo} alt="Stat Workforce" unoptimized className="mb-6 h-auto w-40"/>
      <h1 className="text-3xl font-bold tracking-tight">Hospital profile</h1>
      <IntakeForm/>
      <p className="mt-6 text-sm text-slate-600">Questions? <a className="underline" href="mailto:support@statworkforce.com">support@statworkforce.com</a> · (661) 235-3941</p>
    </div>
  </main>;
}
