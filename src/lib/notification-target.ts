type Notice = { title: string; type: string; payload?: unknown };

// Never navigate to an arbitrary URL from a notification. IDs only select
// records already visible to the signed-in user on the destination screen.
export function notificationTarget(n: Notice, agency = true) {
  const data = n.payload && typeof n.payload === "object" ? n.payload as Record<string,unknown> : {};
  function id(key: string) {
    const value = data[key];
    return typeof value === "string" && /^[\w-]{1,128}$/.test(value) ? value : "";
  }
  const job = id("requestId"), credential = id("credentialId"), item = id("portalId");
  const text = n.type + " " + n.title;
  const target = (section: string, href: string, record = "") => ({ section, href, record });
  if (credential || n.type.startsWith("CREDENTIAL_"))
    return target("credentials", "/worker/credentials" + (credential ? "#credential-" + credential : ""), credential);
  if (!agency) {
    if (n.type === "MESSAGE_RECEIVED") return target("messages", "/worker/messages");
    if (/time off/i.test(text)) return target("leave", "/worker/time-off");
    return target("schedule", "/worker");
  }
  const anchor = item ? "#portal-" + item : "";
  if (/expense request|reimbursement/i.test(text)) return target("requests", "/worker/portal/reimbursements" + anchor, item);
  if (/help request|support request/i.test(text)) return target("requests", "/worker/portal/help" + anchor, item);
  if (/employee document|pay statement|pay stub|tax form/i.test(text)) {
    const pay = data.kind === "PAY_STATEMENT" || data.kind === "TAX_FORM" || /pay statement|pay stub|tax form/i.test(text);
    return target("documents", (pay ? "/worker/portal/pay" : "/worker/portal/resources") + (anchor || "#documents"), item);
  }
  if (/time ?card|punch|time ?sheet|clock[- ]?(in|out)|meal break/i.test(text))
    return target("clock", "/worker/timecards" + (job ? "?shift=" + job : ""), job);
  if (data.cancelled === true) return target("activity", "/worker/portal/assignments");
  if (job) return target("job", "/worker?job=" + job, job);
  if (/skill|competenc|assessment/i.test(text)) return target("skills", "/worker/skills");
  if (/credential|renew|license|document|checklist|screening|vaccin|titer|fit test|certification/i.test(text))
    return target("credentials", "/worker/credentials");
  if (/task|deadline/i.test(text)) return target("tasks", "/worker/portal/tasks");
  if (/availability/i.test(text)) return target("availability", "/worker/availability");
  if (/profile|phone|password|specialt/i.test(text)) return target("profile", "/worker/profile");
  if (/opening|available shift|new shift|new travel/i.test(text))
    return /travel/i.test(text) ? target("travel","/worker/portal/jobs?tab=travel") : target("registry","/worker/portal/jobs?tab=registry");
  if (/shift|assignment|offer|schedule/i.test(text)) return target("activity", "/worker/portal/assignments");
  return target("home", "/worker");
}
