"use server";

import {enqueue,office} from "@/lib/workflow-mail";
import {dispatchWorkflowMail} from "@/lib/staff-mail";
import {after} from "next/server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { InquiryType } from "@/generated/prisma/enums";

const inquirySchema = z.object({
  type: z.enum(InquiryType),
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().max(254).pipe(z.email()),
  details: z.string().trim().max(160),
  message: z.string().trim().min(1).max(2000),
});

export type InquiryState = {
  error?: string;
  values?: { name: string; email: string; details: string; message: string };
};

export async function submitInquiry(type: InquiryType, _state: InquiryState, form: FormData): Promise<InquiryState> {
  if (form.get("website")) redirect("/contact/thanks");
  const values = {
    name: String(form.get("name") ?? "").slice(0, 101),
    email: String(form.get("email") ?? "").slice(0, 255),
    details: String(form.get("details") ?? "").slice(0, 161),
    message: String(form.get("message") ?? "").slice(0, 2001),
  };
  const inquiry = inquirySchema.safeParse({ type, ...values });
  if (!inquiry.success) return { error: "Check your name, email, and message and try again.", values };

  try {
    await prisma.$transaction(async tx=>{
      await tx.staffingInquiry.create({ data: inquiry.data });
      await enqueue(tx,office,"New Stat Workforce website inquiry","A new "+inquiry.data.type.toLowerCase()+" inquiry is ready to review.\n\nhttps://statworkforce.com/admin/inquiries");
    });
    after(dispatchWorkflowMail);
  } catch {
    return { error: "We couldn’t save your message. Please try again or call (661) 235-3941.", values };
  }
  redirect("/contact/thanks");
}
