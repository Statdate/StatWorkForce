"use server";

import { redirect } from "next/navigation";
import { authenticateUser, dashboardPathFor } from "@/lib/auth";
import { createSession, deleteSession } from "@/lib/session";
import { LoginFormSchema, type LoginFormState } from "@/lib/validation/auth";

export async function login(_state: LoginFormState, formData: FormData): Promise<LoginFormState> {
  const validatedFields = LoginFormSchema.safeParse({
    loginType: formData.get("loginType"),
    identifier: formData.get("identifier"),
    password: formData.get("password"),
  });

  if (!validatedFields.success) {
    return { errors: validatedFields.error.flatten().fieldErrors };
  }

  const { loginType, identifier, password } = validatedFields.data;
  if (loginType === "agency" && !identifier.includes("@")) {
    return { message: "Enter the agency email for agency admin access." };
  }
  if (loginType === "staff" && identifier.includes("@")) {
    return { message: "Enter your hospital badge number for workforce access." };
  }
  const result = await authenticateUser(identifier, password);

  if (!result.ok) {
    if (result.reason === "locked") {
      const minutes = Math.ceil(result.retryAfterSeconds / 60);
      return { message: `Too many failed attempts. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.` };
    }
    return { message: "Invalid badge number, email, or password." };
  }

  if (loginType === "agency") {
    const ownerEmail = process.env.AGENCY_ADMIN_EMAIL?.trim().toLowerCase();
    const isOwner = Boolean(
      ownerEmail &&
        result.user.email?.trim().toLowerCase() === ownerEmail &&
        result.user.accountType === "ADMIN" &&
        result.user.badgeNumber === "SW-OWNER-001" &&
        result.user.hospitalId === "stat-workforce-agency",
    );
    if (!isOwner) return { message: "That account does not have agency admin access." };
  } else if (result.user.badgeNumber === "SW-OWNER-001" && result.user.hospitalId === "stat-workforce-agency") {
    return { message: "Use Agency admin access to sign in with your owner email." };
  }

  await createSession(result.user.id, result.user.accountType, result.user.passwordChangedAt);
  redirect(dashboardPathFor(result.user.accountType));
}

export async function logout() {
  await deleteSession();
  redirect("/login");
}
