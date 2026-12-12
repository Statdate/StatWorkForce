"use server";

import { signIn } from "@/lib/sign-in";
import type { LoginFormState } from "@/lib/validation/auth";

export async function ownerLogin(_state: LoginFormState, form: FormData): Promise<LoginFormState> {
  return signIn("agency", form);
}
