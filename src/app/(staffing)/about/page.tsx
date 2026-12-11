import type { Metadata } from "next";
import styles from "../staffing.module.css";

export const metadata: Metadata = { title: "About | Stat Workforce" };

export default function About() {
  return (
    <section className={`${styles.shell} ${styles.interior}`}>
      <div>
        <p className={styles.eyebrow}>About Stat Workforce</p>
        <h1>Built by a nurse.</h1>
        <p className={styles.lede}>Stat Workforce brings a bedside perspective to staffing, with a focus on transparent compensation, clinical standards, and direct communication.</p>
      </div>
      <div className={`${styles.panel} ${styles.founder}`}>
        <p className={styles.eyebrow}>Founder</p>
        <h2>Anthony Brown, RN, CCRN</h2>
        <p>Anthony has been a registered nurse since 2013. He brings about a decade of ICU experience and current PACU experience to Stat Workforce.</p>
      </div>
    </section>
  );
}
