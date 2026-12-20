"use server";

import { revalidatePath } from "next/cache";
import { staffId, staffUser } from "@/lib/agency";
import { prisma } from "@/lib/prisma";
import type { AssignmentKind } from "@/generated/prisma/client";

export async function setJobAlert(kind: AssignmentKind, enabled: boolean) {
  const user = await staffUser();
  if (user.hospitalId !== staffId || !user.email || typeof enabled !== "boolean" ||
    (kind !== "TRAVEL" && kind !== "REGISTRY")) return false;
  const workerId = user.id, email = user.email;
  try {
    if (enabled) {
      await prisma.$transaction(async tx => {
        await tx.jobSubscription.deleteMany({ where: { workerId, kind, email: { not: email } } });
        await tx.jobSubscription.createMany({ data: [{ workerId, email, kind }], skipDuplicates: true });
      });
    } else {
      await prisma.jobSubscription.deleteMany({ where: { workerId, kind } });
    }
  } catch { return false; }
  revalidatePath("/worker");
  revalidatePath("/worker/portal/preferences");
  revalidatePath("/admin/staff");
  return true;
}
