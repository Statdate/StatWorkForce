// Render runs a persistent Node server. Recover queued alerts after a restart
// and retry transient delivery failures without blocking a hospital submission.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    if(process.env.NEXT_PHASE!=="phase-production-build"){
      const {protectFiles}=await import("./lib/secure-files");
      await protectFiles();
    }
    const {processEmployeePushes}=await import("./lib/employee-push");
    async function pushes(){
      try { await processEmployeePushes(); }
      catch { console.warn("Employee push sweep failed; will retry."); }
      finally { setTimeout(pushes,60_000).unref(); }
    }
    setTimeout(pushes,60_000).unref();
    if (!process.env.GMAIL_APP_PASSWORD?.trim()) return;
    const { dispatchJobAlerts, dispatchCredentialReminders } = await import("./lib/staff-mail");
    async function credentials() {
      const hour=Number(new Intl.DateTimeFormat("en-US",{timeZone:"America/Los_Angeles",hourCycle:"h23",hour:"2-digit"}).format(new Date()));
      try { if(hour>=8 && hour<18) await dispatchCredentialReminders(); }
      finally { setTimeout(credentials,3600_000).unref(); }
    }
    setTimeout(credentials,90_000).unref();
    async function check() {
      try { await dispatchJobAlerts(); }
      finally { setTimeout(check, 60_000).unref(); }
    }
    setTimeout(check, 60_000).unref();
  }
}
