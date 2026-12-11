import type { Metadata } from "next";
import Image from "next/image";
import corridor from "./surgical-corridor.webp";
import Link from "next/link";
import styles from "./staffing.module.css";

export const metadata: Metadata = {
  title: "Stat Workforce | Nurse-Led Healthcare Staffing",
  description: "Nurse-led staffing in development for pre-op, PACU, and perioperative care in Southern California.",
};

export default function Home() {
  return (
    <section aria-labelledby="home-title" className={`${styles.shell} ${styles.hero}`}>
      <div>
        <p className={styles.eyebrow}>Southern California</p>
        <h1 id="home-title">Nurse-led<br />healthcare <em>staffing.</em></h1>
        <p className={styles.lede}>Focused on pre-op, PACU, and perioperative care.</p>
        <div className={styles.actions}>
          <Link className={styles.primary} href="/nurses">For nurses <span aria-hidden="true">→</span></Link>
          <Link className={styles.secondary} href="/hospitals">For hospitals <span aria-hidden="true">→</span></Link>
        </div>
        <p className={styles.status}>Preparing to launch. Inquiries welcome. <a href="tel:+16612353941">Call (661) 235-3941</a></p>
      </div>
      <div className={styles.heroVisual}>
        <Image src={corridor} alt="" fill preload sizes="(max-width: 860px) 100vw, (max-width: 1240px) 50vw, 620px" />
      </div>
    </section>
  );
}
