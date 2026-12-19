import "server-only";
import { redirect } from "next/navigation";
import { authenticateUser, dashboardPathFor, type Portal } from "@/lib/auth";
import { hashPassword, validateNewPassword } from "@/lib/password";
import { prisma } from "@/lib/prisma";
import { createSession } from "@/lib/session";
import { LoginFormSchema, type LoginFormState } from "@/lib/validation/auth";

export async function signIn(portal: Exclude<Portal, "mobile">, form: FormData): Promise<LoginFormState> {
  const parsed = LoginFormSchema.safeParse({
    identifier: form.get("identifier"),
    password: form.get("password"),
    intent: form.get("intent"),
  });
  const agency = portal === "agency";
  const label = agency || portal==="staff" ? "email address" : "badge number";
  if (!parsed.success || (portal!=="staff" && parsed.data.identifier.includes("@") !== agency)) {
    return { message: `Enter your ${label} and current password.` };
  }

  const { identifier, password, intent } = parsed.data;
  const result = await authenticateUser(identifier, password, portal);
  if (!result.ok) {
    if(result.reason==="pending") return {message:result.invited
      ? "Your invitation is pending. Open the link from Stat Workforce to activate your account. Contact support if you need a new link."
      : "Your application is under review. We’ll email you if you’re invited to join the staff portal."};
    if (result.reason === "locked") {
      const minutes = Math.ceil(result.retryAfterSeconds / 60);
      return { message: `Too many attempts. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.` };
    }
    return { message: agency || portal==="staff" ? "Check your email and password." : "Check your portal, badge number and password." };
  }

  const { user } = result;
  let changedAt = user.passwordChangedAt;
  if (intent === "change") {
    const next = validateNewPassword(form);
    if (!next.password) return { message: next.error ?? "Check your new password." };
    if (next.password === password) return { message: "Choose a different password." };
    const passwordHash = await hashPassword(next.password);
    changedAt = new Date();
    const updated = await prisma.user.updateMany({
      where: {
        id: user.id, isActive: true, accountType: user.accountType, hospitalId: user.hospitalId,
        badgeNumber: user.badgeNumber, email: user.email, passwordChangedAt: user.passwordChangedAt,
        passwordHash: user.passwordHash,
      },
      data: { passwordHash, passwordChangedAt: changedAt },
    });
    if (updated.count !== 1) return { message: "Your account changed. Please sign in again." };
  }

  await createSession(user.id, user.accountType, changedAt);
  if (user.accountType === "MANAGER" && await prisma.agencyHospital.findUnique({ where: { portalHospitalId: user.hospitalId }, select: { id: true } })) redirect("/hospital");
  if(form.get("view")==="skills"&&portal==="staff"&&user.accountType==="WORKER")redirect("/worker/skills");
  if(form.get("view")==="credentials") {
    if(agency) redirect("/admin/staff?tab=due");
    if(portal==="staff" && user.accountType==="WORKER") redirect("/worker/credentials");
  }
  const job = form.get("job");
  if (portal === "staff" && user.accountType === "WORKER" && typeof job === "string" && /^[a-z0-9]{12,40}$/.test(job)) {
    redirect("/worker?job=" + job);
  }
  redirect(agency ? "/admin" : dashboardPathFor(user.accountType));
}
