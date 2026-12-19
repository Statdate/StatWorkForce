import { PortalFrame } from "../portal-frame";
import { PublicSignIn } from "../public-sign-in";

export default async function StaffLogin({searchParams}:{searchParams:Promise<{view?:string; job?:string}>}){
  return <PortalFrame showLoginPhoto><PublicSignIn initial="staff" credentials={(await searchParams).view==="credentials"} job={(await searchParams).job} /></PortalFrame>;
}
