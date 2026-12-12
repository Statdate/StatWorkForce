import * as z from "zod";

export const LoginFormSchema = z.object({
  identifier: z.string().trim().min(1).max(254),
  password: z.string().min(1).max(256),
  intent: z.enum(["login", "change"]),
});

export type PublicPortal = "hospital" | "staff";
export type LoginFormState = { message: string } | undefined;
export type LoginAction = (state: LoginFormState, data: FormData) => Promise<LoginFormState>;
