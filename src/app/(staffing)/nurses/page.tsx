import type { Metadata } from "next";
import styles from "../staffing.module.css";

export const metadata: Metadata = { title: "For Nurses | Stat Workforce" };

export default function Nurses() {
  return (
    <section className={`${styles.shell} ${styles.interior}`}>
      <div>
        <p className={styles.eyebrow}>For nurses</p>
        <h1>Know what to expect from every assignment.</h1>
        <p className={styles.lede}>We’re building a nurse-led staffing service around clear pay packages and direct communication.</p>
      </div>
      <div className={styles.panel}>
        <h2>Tell us what you’re looking for.</h2>
        <p>Assignments are in development. Share your specialty and preferred location so we can learn what would be a good fit for you.</p>
        <a className={styles.primary} href="mailto:support@statworkforce.com?subject=Nurse%20network%20inquiry&body=Name%3A%0ASpecialty%3A%0APreferred%20location%3A%0A">Email your interest <span aria-hidden="true">↗</span></a>
      </div>
    </section>
  );
}
