import type { Metadata } from "next";
import styles from "../staffing.module.css";
import { InquiryForm } from "./inquiry-form";

export const metadata: Metadata = { title: "Contact | Stat Workforce" };

export default function Contact() {
  return (
    <section className={`${styles.shell} ${styles.interior} ${styles.inquiryLayout}`}>
      <div>
        <p className={styles.eyebrow}>Contact</p>
        <h1>Let’s talk staffing.</h1>
        <p className={styles.lede}>We welcome preliminary inquiries from nurses and hospitals in Southern California.</p>
        <div className={styles.nextSteps}>
          <h2>Prefer to call?</h2>
          <p>Ask about planned scheduled per diem shifts, local contracts, travel assignments, specialties or vendor onboarding.</p>
          <address className={styles.contact}>
            <a href="tel:+16612353941">Call (661) 235-3941</a>
            <a href="mailto:support@statworkforce.com">support@statworkforce.com</a>
          </address>
        </div>
      </div>
      <div id="inquiry" className={styles.panel}>
        <h2>Send us a message</h2>
        <InquiryForm type="GENERAL" />
      </div>
    </section>
  );
}
