import type { Metadata } from "next";
import { InquiryForm } from "../contact/inquiry-form";
import styles from "../staffing.module.css";

export const metadata: Metadata = { title: "For Nurses | Stat Workforce" };

export default function Nurses() {
  return (
    <section className={`${styles.shell} ${styles.interior} ${styles.inquiryLayout}`}>
      <div>
        <p className={styles.eyebrow}>For nurses</p>
        <h1>Know what to expect from every assignment.</h1>
        <p className={styles.lede}>We’re building a nurse-led staffing service around clear pay packages and direct communication.</p>
        <section className={styles.nextSteps}>
          <h2>What to share</h2>
          <p>Tell us about your pre-op, PACU, or perioperative experience, where you’d like to work, and the shifts that suit you. Assignments are still in development.</p>
          <a href="tel:+16612353941">Call (661) 235-3941</a>
        </section>
      </div>
      <div id="inquiry" className={styles.panel}>
        <h2>Register your interest</h2>
        <InquiryForm type="NURSE" />
      </div>
    </section>
  );
}
