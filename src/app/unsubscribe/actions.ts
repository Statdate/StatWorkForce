"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";

export async function unsubscribe(token: string) {
  if (typeof token !== "string" || !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(token))
    return "Open the complete unsubscribe link in your job alert.";
  try {
    const removed = await prisma.jobSubscription.deleteMany({ where: { id: token } });
    revalidatePath("/worker");
    revalidatePath("/admin/staff");
    return removed.count ? "Unsubscribed. You won’t receive more emails from this list." : "This subscription is no longer active.";
  } catch { return "Unable to update alerts. Please try again or email support@statworkforce.com."; }
}
