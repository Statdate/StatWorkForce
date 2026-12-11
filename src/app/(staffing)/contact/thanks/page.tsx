import type { Metadata } from "next";
import Link from "next/link";
import styles from "../../staffing.module.css";

export const metadata: Metadata = {
  title: "Message Received | Stat Workforce",
  robots: { index: false, follow: false },
};

export default function Thanks() {
  return (
    <section className={`${styles.shell} ${styles.thanks}`}>
      <p className={styles.eyebrow}>Message received</p>
      <h1>Thank you for getting in touch.</h1>
      <p className={styles.lede}>We’ll review your inquiry and reply to the email address you provided.</p>
      <div className={styles.actions}>
        <Link className={styles.primary} href="/">Back to home</Link>
        <a className={styles.secondary} href="tel:+16612353941">Call (661) 235-3941</a>
      </div>
    </section>
  );
}
