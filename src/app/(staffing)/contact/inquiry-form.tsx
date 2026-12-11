"use client";

import Link from "next/link";
import { useActionState } from "react";
import type { InquiryType } from "@/generated/prisma/enums";
import { submitInquiry } from "./actions";
import styles from "../staffing.module.css";

const copy: Record<InquiryType, { details: string; placeholder: string; message: string }> = {
  NURSE: { details: "Specialty and preferred location", placeholder: "PACU, Los Angeles, local contract", message: "Share your preferred service: scheduled per diem, local contract or travel, and your general availability." },
  HOSPITAL: { details: "Hospital or department", placeholder: "Facility name and unit", message: "Tell us your anticipated coverage type (per diem, local or travel), specialty, dates and vendor onboarding requirements." },
  GENERAL: { details: "Organization", placeholder: "Your organization", message: "How can we help?" },
};

export function InquiryForm({ type }: { type: InquiryType }) {
  const [state, action, pending] = useActionState(submitInquiry.bind(null, type), {});
  const labels = copy[type];

  return (
    <form action={action} className={styles.inquiryForm}>
      <div className={styles.fieldPair}>
        <label>Name<input name="name" autoComplete="name" maxLength={100} required defaultValue={state.values?.name} /></label>
        <label>Email<input name="email" type="email" autoComplete="email" maxLength={254} required defaultValue={state.values?.email} /></label>
      </div>
      <label>{labels.details} <span>(optional)</span><input name="details" maxLength={160} placeholder={labels.placeholder} defaultValue={state.values?.details} /></label>
      <label>Message<textarea name="message" rows={4} maxLength={2000} required placeholder={labels.message} defaultValue={state.values?.message} /></label>
      <div hidden><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      <p className={styles.formNote}>Please keep patient information, medical records, and identity documents out of this form. <Link href="/privacy">Privacy Policy</Link></p>
      {state.error && <p className={styles.formError} role="alert">{state.error}</p>}
      <p className={styles.formNote}>Prefer email? <a href="mailto:support@statworkforce.com">support@statworkforce.com</a></p>
      <button className={styles.primary} disabled={pending}>{pending ? "Sending…" : "Send message"} <span aria-hidden="true">→</span></button>
    </form>
  );
}
