import { authenticateUser } from "@/lib/auth";
import { createMobileToken } from "@/lib/session";
import { corsJson, corsOptionsResponse } from "@/lib/cors";
import { z } from "zod";

const MobileLoginSchema = z.object({
  badgeNumber: z.string().trim().min(1),
  password: z.string().min(1),
});

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const validatedFields = MobileLoginSchema.safeParse(body);

  if (!validatedFields.success) {
    return corsJson({ error: "Badge number and password are required." }, { status: 400 });
  }

  const { badgeNumber, password } = validatedFields.data;
  const result = await authenticateUser(badgeNumber, password, "mobile");

  if (!result.ok) {
    if (result.reason === "locked") {
      return corsJson(
        { error: "Too many failed attempts. Try again later." },
        { status: 429, headers: { "Retry-After": String(result.retryAfterSeconds) } }
      );
    }
    return corsJson({ error: "Invalid badge number or password." }, { status: 401 });
  }

  const { user } = result;
  const token = await createMobileToken(user.id, user.accountType, user.passwordChangedAt);

  return corsJson({
    token,
    user: {
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      accountType: user.accountType,
    },
  });
}

export async function OPTIONS() {
  return corsOptionsResponse();
}
