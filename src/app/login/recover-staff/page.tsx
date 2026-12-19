import Link from "next/link";
import {PortalFrame} from "../portal-frame";
import {ResetForm} from "./forms";
export const metadata={title:"Staff password reset | Stat Workforce",robots:{index:false,follow:false},referrer:"no-referrer" as const};
export default function Page(){
  return <PortalFrame><h1 className="mb-4 text-3xl font-bold">Reset staff password</h1><ResetForm/><Link className="mt-5 block text-sm underline" href="/login/staff">Back to Staff sign-in</Link></PortalFrame>;
}
