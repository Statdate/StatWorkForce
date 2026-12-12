"use server";

import { redirect } from "next/navigation";
import { getApiUser, isAgencyAdmin } from "@/lib/dal";
import { deleteSession } from "@/lib/session";
import { signIn } from "@/lib/sign-in";
import type { LoginFormState } from "@/lib/validation/auth";

export async function login(_state: LoginFormState, form: FormData): Promise<LoginFormState> {
  const portal = form.get("loginType");
  if (portal !== "hospital" && portal !== "staff") {
    return { message: "Choose Hospitals or Staff." };
  }
  return signIn(portal, form);
}

export async function logout() {
  const user = await getApiUser();
  await deleteSession();
  redirect(user && isAgencyAdmin(user) ? "/owner/login" : "/login");
}
