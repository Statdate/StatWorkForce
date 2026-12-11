import type { Metadata } from "next";
import styles from "../staffing.module.css";

export const metadata: Metadata = { title: "Contact | Stat Workforce" };

export default function Contact() {
  return (
    <section className={`${styles.shell} ${styles.interior}`}>
      <div>
        <p className={styles.eyebrow}>Contact</p>
        <h1>Let’s talk staffing.</h1>
        <p className={styles.lede}>We welcome preliminary inquiries from nurses and hospitals in Southern California.</p>
      </div>
      <div className={styles.panel}>
        <h2>Get in touch</h2>
        <address className={styles.contact}>
          <a href="mailto:support@statworkforce.com">support@statworkforce.com</a>
          <a href="tel:+16612353941">(661) 235-3941</a>
        </address>
        <p>Please keep patient information, medical records, identity documents, and other sensitive records out of email. We’ll use your email to respond to your inquiry.</p>
      </div>
    </section>
  );
}
