import {PortalFrame} from "../portal-frame";
import {HospitalResetForm} from "./forms";
export const metadata={title:"Hospital password reset | Stat Workforce",robots:{index:false,follow:false},referrer:"no-referrer" as const};
export default function Page(){
  return <PortalFrame><h1 className="mb-4 text-3xl font-bold">Reset hospital password</h1><HospitalResetForm/></PortalFrame>;
}
