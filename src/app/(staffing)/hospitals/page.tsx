import type { Metadata } from "next";
import { InquiryForm } from "../contact/inquiry-form";
import { Specialties } from "../specialties";
import styles from "../staffing.module.css";

export const metadata: Metadata = { title: "For Hospitals | Stat Workforce" };

export default function Hospitals() {
  return (
    <div className={styles.shell}>
      <section className={`${styles.interior} ${styles.inquiryLayout}`}>
        <div>
          <p className={styles.eyebrow}>For hospitals</p>
          <h1>Plan ahead for surgical staffing.</h1>
          <p className={styles.lede}>We’re developing a focused service for surgical departments in Southern California, with careful screening and a direct point of contact.</p>
          <section className={styles.nextSteps}>
            <h2>What to bring to the conversation</h2>
            <p>Share the department, anticipated dates or shifts, and any vendor onboarding requirements. We’re taking preliminary inquiries as we prepare to launch.</p>
            <a href="tel:+16612353941">Call (661) 235-3941</a>
          </section>
        </div>
        <div id="inquiry" className={styles.panel}>
          <h2>Send a coverage inquiry</h2>
          <InquiryForm type="HOSPITAL" />
        </div>
      </section>
      <Specialties />
    </div>
  );
}
