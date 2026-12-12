import { PortalFrame } from "../portal-frame";
import { PublicSignIn } from "../public-sign-in";

export default function StaffLogin(){
  return <PortalFrame><PublicSignIn initial="staff" /></PortalFrame>;
}
