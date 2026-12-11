"use server";

import { createHash, timingSafeEqual } from "node:crypto";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/password";

const SetupSchema = z.object({
  setupToken: z.string().min(1).max(256),
  password: z.string().min(14).max(128),
  confirmPassword: z.string().min(1).max(128),
}).refine((value) => value.password === value.confirmPassword, {
  path: ["confirmPassword"],
  message: "Passwords do not match.",
});

export type OwnerSetupState = { message?: string; errors?: { password?: string[]; confirmPassword?: string[]; setupToken?: string[] } } | undefined;

function sameSecret(received: string, expected: string) {
  const left = createHash("sha256").update(received).digest();
  const right = createHash("sha256").update(expected).digest();
  return timingSafeEqual(left, right);
}

export async function setupAgencyOwner(_state: OwnerSetupState, formData: FormData): Promise<OwnerSetupState> {
  const fields = SetupSchema.safeParse({
    setupToken: formData.get("setupToken"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!fields.success) return { errors: fields.error.flatten().fieldErrors };

  const configuredSecret = process.env.AGENCY_ADMIN_SETUP_SECRET;
  const email = process.env.AGENCY_ADMIN_EMAIL?.trim().toLowerCase();
  if (!configuredSecret || configuredSecret.length < 32 || !email) {
    return { message: "Owner setup is not enabled. Contact the site administrator." };
  }
  if (!sameSecret(fields.data.setupToken, configuredSecret)) {
    return { message: "Setup token is invalid." };
  }

  const passwordHash = await hashPassword(fields.data.password);
  try {
    await prisma.$transaction(async (tx) => {
      const existing = await tx.user.findUnique({ where: { email } });
      if (existing) throw new Error("OWNER_ALREADY_EXISTS");
      await tx.hospital.create({
        data: {
          id: "stat-workforce-agency",
          name: "Stat Workforce Agency",
          users: {
            create: {
              accountType: "ADMIN",
              badgeNumber: "SW-OWNER-001",
              passwordHash,
              firstName: "Anthony",
              lastName: "Brown",
              email,
            },
          },
        },
      });
    }, { isolationLevel: "Serializable" });
  } catch (error) {
    if (error instanceof Error && error.message === "OWNER_ALREADY_EXISTS") {
      return { message: "An account already uses the agency owner email. Setup is closed." };
    }
    if (error instanceof Error && "code" in error && error.code === "P2002") {
      return { message: "Owner setup has already been completed." };
    }
    throw error;
  }

  redirect("/login?owner=created");
}
