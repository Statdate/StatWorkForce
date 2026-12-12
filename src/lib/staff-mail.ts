import "server-only";
import { createTransport } from "nodemailer";

const user="support@statworkforce.com";
export function mailReady(){ return !!process.env.GMAIL_APP_PASSWORD?.trim(); }

export async function sendInvitation(email:string, link:string, mode:"migrate"|"confirm"|"setup") {
  const pass=process.env.GMAIL_APP_PASSWORD?.replace(/\s/g,"");
  if(!pass) return false;
  const transport=createTransport({
    host:"smtp.gmail.com", port:465, secure:true,
    auth:{user,pass}, connectionTimeout:8000, greetingTimeout:8000, socketTimeout:15000,
    disableFileAccess:true,disableUrlAccess:true,
  });
  const step=mode==="migrate"?"Enter your current staff password to replace your badge login with this email.":mode==="confirm"?"Enter the password you chose when signing up.":"Choose a password for your staff account.";
  const text=[
    "Welcome to Stat Workforce",
    "We’ve invited you to our staff portal. Your sign-in email is "+email+".",
    "Open this private link within 48 hours. "+step,
    link,
    "After activation, sign in at https://statworkforce.com/login/staff to share availability, manage credentials and view opportunities.",
    "This invitation does not confirm employment or a shift. If you did not expect it, ignore this email. Never forward the link or share your password.",
    "Stat Workforce | (661) 235-3941 | "+user,
  ].join("\n\n");
  try{
    const result=await transport.sendMail({
      from:{name:"Stat Workforce",address:user}, to:{address:email,name:""},
      subject:"Activate your Stat Workforce staff account", text
    });
    return result.accepted.length===1;
  } catch {return false;}
}
