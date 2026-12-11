import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import hospitalTeam from "./hospital-team.webp";
import { ServiceLines, Specialties } from "./specialties";
import styles from "./staffing.module.css";

export const metadata: Metadata = {
  title: "Stat Workforce | Nurse-Led Healthcare Staffing",
  description: "Stat Workforce is preparing nurse-led healthcare staffing in Southern California: scheduled per diem shifts, local RN contracts and travel nursing, initially focused on PACU and PreOp.",
};

export default function Home() {
  return (
    <>
      <section aria-labelledby="home-title" className={styles.heroBackdrop}>
        <div className={`${styles.shell} ${styles.hero}`}>
          <div>
            <p className={styles.eyebrow}>Nurse-led staffing · Southern California</p>
            <h1 id="home-title">Healthcare staffing. <em>Built by a nurse.</em></h1>
            <p className={styles.lede}>Stat Workforce is developing scheduled per diem coverage, local nursing contracts and travel assignments for Southern California hospitals, starting with PACU and PreOp.</p>
            <div className={styles.actions}>
              <Link className={styles.primary} href="/nurses">For nurses <span aria-hidden="true">→</span></Link>
              <Link className={styles.secondary} href="/hospitals">For hospitals <span aria-hidden="true">→</span></Link>
            </div>
          </div>
          <div className={styles.heroVisual}>
            <Image src={hospitalTeam} alt="Nurses and a doctor talking at a hospital station" fill preload sizes="(max-width: 860px) calc(100vw - 40px), 600px" />
          </div>
        </div>
      </section>
      <section className={`${styles.shell} ${styles.audience}`} aria-label="Staffing inquiries">
        <div className={styles.audienceCard}>
          <h2>For nurses</h2>
          <p>Tell us about your specialty, availability and interest in per diem shifts, local contracts or travel assignments.</p>
          <Link href="/nurses#inquiry">Register your interest <span aria-hidden="true">↗</span></Link>
        </div>
        <div className={styles.audienceCard}>
          <h2>For hospitals</h2>
          <p>Share your anticipated shift coverage, local or travel contract needs, and vendor onboarding process.</p>
          <Link href="/hospitals#inquiry">Discuss coverage needs <span aria-hidden="true">↗</span></Link>
        </div>
      </section>
      <div className={styles.shell}><ServiceLines /></div>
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
