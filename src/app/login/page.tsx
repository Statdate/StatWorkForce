import { PortalFrame } from "./portal-frame";
import { PublicSignIn } from "./public-sign-in";

export const metadata = { title: "Hospital and staff sign in | Stat Workforce" };

export default function LoginPage() {
  return <PortalFrame showLoginPhoto><PublicSignIn /></PortalFrame>;
}
