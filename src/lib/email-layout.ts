const escapeHtml = (s:string) => s.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;");
const site = "https://statworkforce.com";
const actions: Record<string,string> = {
  "/admin/inquiries":"Review inquiries", "/worker/portal/assignments":"My assignments", "/worker/timecards":"Review timecard",
  "/login/recover-hospital":"Reset hospital password",
  "/admin":"Review staffing", "/hospital":"View hospital requests",
  "/hospital-intake":"Complete hospital profile",
  "/login/recover-staff":"Set my staff password", "/activate":"Activate my account", "/owner/reset":"Reset password",
  "/worker/skills":"Open my skills checklist", "/worker":"View assignment", "/worker/credentials":"Review my credentials",
  "/admin/staff":"Open agency staff", "/unsubscribe":"Manage email preferences",
  "/login/staff":"Staff sign in",
};
export type Deadline = { label:string; detail:string; urgent:boolean };
export function brandedEmail(subject:string,text:string,items:Deadline[]=[]) {
  const rows = items.map(i=>`<tr><td style="padding:12px 14px;border-bottom:4px solid white;border-left:4px solid ${i.urgent?"#be123c":"#d97706"};background:${i.urgent?"#fff1f2":"#fffbeb"};color:${i.urgent?"#881337":"#78350f"}"><strong>${escapeHtml(i.label)}</strong><br>${escapeHtml(i.detail)}</td></tr>`).join("");
  const body=text.split("\n\n").map(p=>{
    if (rows && p===deadlineText(items)) return `<table role="presentation" width="100%" cellspacing="0">${rows}</table>`;
    if (p.startsWith(site+"/") && !/\s/.test(p)) {
      const path=p.slice(site.length).split(/[?#]/)[0];
      if(Object.hasOwn(actions,path)) return `<p style="margin:24px 0"><a href="${escapeHtml(p)}" style="${path==="/unsubscribe"?"color:#31536a":"display:inline-block;background:#102d44;border-radius:9px;padding:14px 22px;color:white;text-decoration:none;font-weight:bold"}">${actions[path]}</a></p>`;
    }
    return '<p style="margin:16px 0">'+escapeHtml(p).replaceAll("\n","<br>")+"</p>";
  }).join("");
  return `<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width,initial-scale=1">
<style>
@media (prefers-color-scheme: dark) {
  .sw-light { display:none !important; }
  .sw-dark { display:block !important; max-height:none !important; overflow:visible !important; }
}
</style></head>
<body style="margin:0;background:#eef3f6;padding:24px 10px;font:16px/1.55 Arial,sans-serif;color:#33485b">
<table role="presentation" width="100%" cellspacing="0" align="center" style="max-width:560px;background:white;border-radius:16px;border-top:5px solid #ab183c;margin:auto">
<tr><td style="padding:26px 6% 12px;overflow-wrap:anywhere"><img class="sw-light" width="154" style="display:block" src="${site}/api/brand/light/stat-email-logo.png" alt="Stat Workforce">
<!--[if !mso]><!--><img class="sw-dark" width="154" style="display:none;max-height:0;overflow:hidden;mso-hide:all;border-radius:6px" src="${site}/api/brand/dark/stat-email-logo.png" alt="Stat Workforce"><!--<![endif]-->
<h1 style="font:bold 24px/1.25 Arial,sans-serif;color:#102d44;margin:22px 0 12px">${escapeHtml(subject)}</h1>${body}</td></tr>
<tr><td style="border-top:1px solid #e4ebef;padding:18px 6%;font-size:13px;color:#496478">Stat Workforce &nbsp;·&nbsp; (661) 235-3941<br><a style="color:#31536a" href="mailto:support@statworkforce.com">support@statworkforce.com</a></td></tr></table></body></html>`;
}
const deadlineText=(items:Deadline[])=>items.map(i=>i.label+" · "+i.detail).join("\n");
export function reminderMessage(items:Deadline[],owner=false) {
  const subject=owner?"Staff credential summary":"Your credential reminder";
  const text=[owner?"These deadlines need attention. Sign in to review staff records.":"Review these dates in your private portal. License uploads are optional. Contact the agency for any checks that need review.",
    deadlineText(items),site+(owner?"/admin/staff?tab=due":"/worker/credentials"),
    "For your privacy, please don’t send documents or credential numbers by email."].join("\n\n");
  return {subject,text,html:brandedEmail(subject,text,items)};
}
