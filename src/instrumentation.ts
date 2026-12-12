// Render runs a persistent Node server. Recover queued alerts after a restart
// and retry transient delivery failures without blocking a hospital submission.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    if (!process.env.GMAIL_APP_PASSWORD?.trim()) return;
    const { dispatchJobAlerts } = await import("./lib/staff-mail");
    async function check() {
      try { await dispatchJobAlerts(); }
      finally { setTimeout(check, 60_000).unref(); }
    }
    setTimeout(check, 60_000).unref();
  }
}
