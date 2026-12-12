import { PortalFrame } from "../login/portal-frame";
import { Activation } from "./activation";

export const metadata={title:"Activate staff account | Stat Workforce",robots:{index:false,follow:false},referrer:"no-referrer" as const};
export default function Activate(){
  return <PortalFrame><Activation/></PortalFrame>;
}
