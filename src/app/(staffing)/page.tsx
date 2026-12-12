import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import hospitalTeam from "./hospital-team.webp";
import { Specialties } from "./specialties";
import styles from "./staffing.module.css";

export const metadata: Metadata = {
  title: "Stat Workforce | Nurse-Led PACU & PreOp Staffing",
  description: "Stat Workforce is preparing a nurse-led staffing service for PACU and PreOp teams in Southern California.",
};

export default function Home() {
  return (
    <>
      <section aria-labelledby="home-title" className={styles.heroBackdrop}>
        <div className={`${styles.shell} ${styles.hero}`}>
          <div>
            <p className={styles.eyebrow}>Nurse-led staffing · Southern California</p>
            <h1 id="home-title">Focused on the care <em>before and after surgery.</em></h1>
            <p className={styles.lede}>Stat Workforce is building a staffing service for PACU and PreOp nurses and the surgical teams that need them.</p>
            <div className={styles.actions}>
              <Link className={styles.primary} href="/nurses">Sign up for work <span aria-hidden="true">→</span></Link>
              <Link className={styles.secondary} href="/hospitals">For hospitals <span aria-hidden="true">→</span></Link>
            </div>
          </div>
          <div className={styles.heroVisual}>
            <Image src={hospitalTeam} alt="A nurse caring for a patient recovering after surgery in a modern hospital recovery room" fill preload sizes="(max-width: 860px) calc(100vw - 40px), 600px" />
          </div>
        </div>
      </section>
      <section className={`${styles.shell} ${styles.audience}`} aria-label="Staffing inquiries">
        <div className={styles.audienceCard}>
          <h2>For nurses</h2>
          <p>Tell us about your perioperative experience and what you’re looking for in a future assignment.</p>
          <Link href="/nurses#signup">Sign up for opportunities <span aria-hidden="true">↗</span></Link>
        </div>
        <div className={styles.audienceCard}>
          <h2>For hospitals</h2>
          <p>Share your anticipated coverage needs, shift requirements, or vendor onboarding process.</p>
          <Link href="/hospitals#inquiry">Discuss coverage needs <span aria-hidden="true">↗</span></Link>
        </div>
      </section>
      <div className={styles.focusBand}>
        <div className={styles.shell}><Specialties /></div>
      </div>
      <section className={`${styles.shell} ${styles.aboutStrip}`}>
        <h2>Founded by a nurse</h2>
        <p>Anthony Brown, RN, CCRN, brings bedside experience in intensive care and post-anesthesia recovery to Stat Workforce.</p>
        <Link href="/about">About Stat Workforce</Link>
      </section>
    </>
  );
}
