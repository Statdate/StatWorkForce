import { PortalFrame } from "../portal-frame";
import { PublicSignIn } from "../public-sign-in";

export default async function StaffLogin({searchParams}:{searchParams:Promise<{job?:string}>}){
  return <PortalFrame showLoginPhoto><PublicSignIn initial="staff" job={(await searchParams).job} /></PortalFrame>;
}
