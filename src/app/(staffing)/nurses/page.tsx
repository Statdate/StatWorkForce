import { getPublicJobs } from "@/lib/data/public-jobs";
import { RoleFields, StaffSpecialties } from "../../portal-ui";
import { Signup } from "./signup";
import Link from "next/link";
import type { Metadata } from "next";
import { InquiryForm } from "../contact/inquiry-form";
import styles from "../staffing.module.css";

export const metadata: Metadata = { title: "For Nurses | Stat Workforce" };

export default async function Nurses({searchParams}:{searchParams:Promise<{ref?:string;job?:string}>}) {
  const {ref,job}=await searchParams;
  const opening=job?(await getPublicJobs()).find(j=>j.id===job):undefined;
  const referral=typeof ref==="string"&&/^[a-f0-9]{24}$/.test(ref)?ref:"";
  return (
    <section className={`${styles.shell} ${styles.interior} ${styles.inquiryLayout}`}>
      <div>
        <p className={styles.eyebrow}>For nurses</p>
        <h1>Find work that fits your schedule.</h1>
        <p className={styles.lede}>We’re building a nurse-led staffing service around clear pay packages and direct communication.</p>
        <section className={styles.nextSteps}>
          <h2>What happens next</h2>
          <p>Choose registry shifts, travel contracts or both. We’ll review your information and email you if we invite you to the staff portal. Signing up doesn’t guarantee an assignment.</p>
          <a href="tel:+16612353941">Call (661) 235-3941</a>
        </section>
        <Link className={styles.secondary+" mt-5"} href="/login/staff">Already registered? Sign in</Link>
      </div>
      <div id="signup" className={styles.panel}>
        <h2>Sign up for work opportunities</h2>
        {job&&<p role="status">{opening?"Applying for "+opening.specialty+" "+opening.nurseType+" · "+opening.city+" "+opening.state+" · "+opening.weeks+" weeks":"This contract is no longer available. You can still submit a general application."}</p>}
        <Signup key={opening?.id} job={opening?.id} referral={referral}><RoleFields single={false} /><StaffSpecialties /></Signup>
        <details id="inquiry" className="mt-6 border-t border-slate-200 pt-5">
          <summary className="text-sm font-semibold text-teal-900">Ask a question without signing up</summary>
          <InquiryForm type="NURSE" />
        </details>
      </div>
    </section>
  );
}
