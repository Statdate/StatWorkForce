"use server";

import { randomBytes } from "node:crypto";
import { requireAgencyAdmin } from "@/lib/dal";
import { testStaffMail } from "@/lib/staff-mail";

export async function runDeliveryCheck(){
  await requireAgencyAdmin();
  const reference=randomBytes(4).toString("hex").toUpperCase();
  const result=await testStaffMail(reference);
  return {
    accepted:"Gmail accepted the test. Check support@statworkforce.com for reference "+reference+".",
    unconfigured:"Gmail setup is pending. No test email was sent.",
    authentication:"Gmail rejected the sign-in. Check the app password in Render.",
    connection:"Could not connect to Gmail. Check your mailbox before trying again.",
    unsent:"Delivery was not confirmed. Check your mailbox before trying again."
  }[result];
}
