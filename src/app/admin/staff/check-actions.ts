"use server";

import { revalidatePath } from "next/cache";
import { requireAgencyAdmin } from "@/lib/dal";
import { applyCheck } from "@/lib/data/checks";
import { sendItemReminder, mailReady } from "@/lib/staff-mail";

export async function sendReminder(workerId:string,item:string[]) {
  await requireAgencyAdmin();
  if(!mailReady())return "Email service unavailable.";
  if(typeof workerId!=="string"||!Array.isArray(item)||item.some(v=>typeof v!=="string"))return "Invalid request.";
  const message=await sendItemReminder(workerId,item);
  revalidatePath("/admin/staff/"+workerId);
  return message;
}

export async function updateCheck(form:FormData) {
  const admin=await requireAgencyAdmin();
  const workerId=String(form.get("worker"));
  const message=await applyCheck(admin,form);
  for(const path of ["/admin/staff/"+workerId,"/admin/staff","/admin","/worker","/worker/credentials"])revalidatePath(path);
  return message;
}
