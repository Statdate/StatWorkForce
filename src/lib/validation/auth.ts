import * as z from "zod";

export const LoginFormSchema = z.object({
  loginType: z.enum(["agency", "staff"]),
  identifier: z
    .string()
    .trim()
    .min(1, { error: "Badge number or email is required." }),
  password: z.string().min(1, { error: "Password is required." }),
});

export type LoginFormState =
  | {
      errors?: {
        loginType?: string[];
        identifier?: string[];
        password?: string[];
      };
      message?: string;
    }
  | undefined;
