"use server";

import { redirect } from "next/navigation";
import { authenticateUser, dashboardPathFor } from "@/lib/auth";
import { createSession, deleteSession } from "@/lib/session";
import { LoginFormSchema, type LoginFormState } from "@/lib/validation/auth";

export async function login(_state: LoginFormState, formData: FormData): Promise<LoginFormState> {
  const validatedFields = LoginFormSchema.safeParse({
    identifier: formData.get("identifier"),
    password: formData.get("password"),
  });

  if (!validatedFields.success) {
    return { errors: validatedFields.error.flatten().fieldErrors };
  }

  const { identifier, password } = validatedFields.data;
  const result = await authenticateUser(identifier, password);

  if (!result.ok) {
    if (result.reason === "locked") {
      const minutes = Math.ceil(result.retryAfterSeconds / 60);
      return { message: `Too many failed attempts. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.` };
    }
    return { message: "Invalid badge number, email, or password." };
  }

  await createSession(result.user.id, result.user.accountType, result.user.passwordChangedAt);
  redirect(dashboardPathFor(result.user.accountType));
}

export async function logout() {
  await deleteSession();
  redirect("/login");
}
