import "server-only";
import { skillMail } from "./skill-mail";
import { requestItems } from "./check-mail";
import { brandedEmail } from "./email-layout";
import { processCredentialReminders } from "./credential-reminders";
import { processShiftNotices } from "./shift-notices";
import { processJobAlerts } from "./job-alerts";
import { createTransport } from "nodemailer";

const user="support@statworkforce.com";
export function mailReady(){ return !!process.env.GMAIL_APP_PASSWORD?.trim(); }

async function deliver(email:string, subject:string, text:string, html=brandedEmail(subject,text)) {
  const pass=process.env.GMAIL_APP_PASSWORD?.replace(/\s/g,"");
  if(!pass) return "unconfigured";
  const transport=createTransport({
    host:"smtp.gmail.com", port:465, secure:true,
    auth:{user,pass}, connectionTimeout:8000, greetingTimeout:8000, socketTimeout:15000,
    disableFileAccess:true,disableUrlAccess:true,
  });
  try{
    const result=await transport.sendMail({
      from:{name:"Stat Workforce",address:user}, to:{address:email,name:""},
      subject, text, html
    });
    return result.accepted.length===1 ? "accepted" : "unsent";
  } catch(error) {
    if(error instanceof Error && "code" in error){
      if(error.code==="EAUTH") return "authentication";
      if(error.code==="ETIMEDOUT" || error.code==="ECONNECTION") return "connection";
    }
    return "unsent";
  }
}

export async function sendApplicationEmails(email: string) {
  const [receipt, notification] = await Promise.all([
    deliver(email, "Stat Workforce received your application", [
      "Thank you for applying to Stat Workforce. Your application is ready for our team to review.",
      "If we invite you to the staff portal, you’ll receive a separate email with activation instructions.",
      "Questions? Reply to this email or call (661) 235-3941.",
    ].join("\n\n")),
    deliver(user, "New Stat Workforce nursing application", [
      "A new nursing application is ready for review.",
      "Sign in to the Stat Workforce staff administration page to review it.",
      "https://statworkforce.com/admin/staff",
    ].join("\n\n")),
  ]);
  if (receipt !== "accepted" || notification !== "accepted") {
    console.error("Staff application email delivery", { receipt, notification });
  }
}

export async function sendInvitation(email:string, link:string, mode:"migrate"|"confirm"|"setup") {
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
  return (await deliver(email,"Activate your Stat Workforce staff account",text))==="accepted";
}

// Only send this check to our own mailbox. No enrollment record or activation token.
export function testStaffMail(reference:string){
  return deliver(user,"Stat Workforce invitation email test "+reference,
    "Your Stat Workforce website sent this delivery check using the staff invitation service. No employee was added and no access was granted.\n\nReference "+reference);
}

export async function dispatchShiftNotices(){
  if(!mailReady())return;
  try{await processShiftNotices(deliver);}
  catch{console.error("Shift notification processing failed. Pending notices will retry.");}
}

export async function dispatchJobAlerts() {
  await dispatchShiftNotices();
  if (!mailReady()) return;
  try {
    await processJobAlerts(deliver);
  } catch {
    console.error("Could not finish processing job alerts. Pending alerts will retry.");
  }
}

export async function sendOwnerReset(email: string, grant: string) {
  return deliver(email, "Reset your Stat Workforce admin password", [
    "A password reset was requested for your Stat Workforce agency admin account.",
    "Open this private link within 30 minutes to choose a new password.",
    "https://statworkforce.com/owner/reset#" + grant,
    "If you didn’t request this, ignore this email. Your password will stay the same. Never forward this link.",
  ].join("\n\n"));
}

export async function dispatchCredentialReminders() {
  if (!mailReady()) return;
  try { await processCredentialReminders(deliver); await skillMail(deliver,new Date()); }
  catch { console.error("Credential reminder sweep failed"); }
}

export function sendItemReminder(workerId:string,item:string[]) {
  return requestItems(workerId,item,deliver);
}

export async function emailAssessment(id:string,manual=false){
  if(!mailReady())return "Email unavailable.";
  try {return await skillMail(deliver,new Date(),id,manual);}
  catch {return "Check delivery in the staff record.";}
}

export async function sendBadgeRecovery(email:string,token:string){
  return await deliver(email,"Reset your Stat Workforce staff password",[
    "Your agency administrator requested a password reset for your existing staff badge.",
    "Use this private link once within 30 minutes, before your activation invitation expires.",
    "https://statworkforce.com/login/recover-staff#"+token,
    "Then open your separate activation email and use the new password. Your sign-in email will not change until activation.",
    "If you did not request this, contact support@statworkforce.com. Never forward this link."
  ].join("\n\n"))==="accepted";
}

export async function sendStaffReset(email:string,token:string,activate:boolean){
  return await deliver(email,"Reset your Stat Workforce staff password",[
    "Choose a new password using the private link below. It works once for 30 minutes.",
    "https://statworkforce.com/login/recover-staff#"+token,
    activate?"Saving your password also activates this staff email. You can skip your earlier invitation.":"Use your staff email and new password to sign in.",
    "If you didn’t request this, ignore this message. Never forward the link."
  ].join("\n\n"))==="accepted";
}

export async function sendIntake(email:string,token:string){
  return await deliver(email,"Complete your hospital profile with Stat Workforce",[
    "Thank you for your interest in Stat Workforce. Tell us about your facility, staffing needs and vendor onboarding process so we can follow up with the right team.",
    "https://statworkforce.com/hospital-intake#"+token,
    "No login is required. This private form accepts one response within seven days. Please use business information only and leave out patient details.",
    "Submitting a profile does not create a contract or a staffing order. Reply to this email if you have questions."
  ].join("\n\n"))==="accepted";
}

export async function sendHospitalReset(email:string,token:string){
  return await deliver(email,"Reset your Stat Workforce hospital password",[
    "Use the button below to choose a new password for your hospital portal. This private link works once and expires in 30 minutes.",
    "https://statworkforce.com/login/recover-hospital#"+token,
    "After saving, select Hospitals and sign in with this email and your new password.",
    "If you didn’t request this, ignore this email. Your password will stay the same. Never forward this link."
  ].join("\n\n"))==="accepted";
}
