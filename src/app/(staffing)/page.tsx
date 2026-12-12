import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import hospitalTeam from "./hospital-team.webp";
import { Specialties } from "./specialties";
import styles from "./staffing.module.css";

export const metadata: Metadata = {
  title: "Stat Workforce | Travel Nursing & Per Diem",
  description: "Explore future travel and per diem nursing opportunities with Stat Workforce, a nurse-led healthcare staffing company in Southern California.",
};

const steps = [
  ["01", "Create your profile", "Tell us about your experience and preferred work."],
  ["02", "Connect with us", "We review your information and discuss your preferences."],
  ["03", "Prepare for opportunities", "Complete applicable credentialing before placement."],
];

export default function Home() {
  return (
    <>
      <section aria-labelledby="home-title" className={styles.recruitHero}>
        <div className={styles.shell + " " + styles.hero}>
          <div>
            <p className={styles.eyebrow}>Travel nursing &amp; per diem</p>
            <h1 id="home-title">Your nursing career.<br/><em>Local to anywhere.</em></h1>
            <p className={styles.lede}>Choose the work that fits your life. Stat Workforce is building a nurse-led staffing service around flexible opportunities, transparent pay and direct communication.</p>
            <div className={styles.actions}>
              <Link className={styles.primary} href="/nurses#signup">Apply now <span aria-hidden="true">→</span></Link>
              <Link className={styles.secondary} href="/login/staff">Nurse sign in</Link>
            </div>
          </div>
          <div className={styles.heroVisual}>
            <Image src={hospitalTeam} alt="A nurse caring for a patient recovering after surgery" fill preload unoptimized sizes="(max-width: 860px) calc(100vw - 40px), 600px" />
          </div>
        </div>
      </section>
      <section id="opportunities" className={styles.shell + " " + styles.opportunityPanel} aria-label="Work opportunities">
        <div><p className={styles.eyebrow}>Find your fit</p><h2>Explore opportunities</h2><p>We're preparing to launch in Southern California. Join our network to be considered for future assignments.</p></div>
        <Link href="/nurses#signup" className={styles.primary}>Register your interest →</Link>
      </section>
      <section id="work-your-way" className={styles.shell + " " + styles.workSection}>
        <p className={styles.eyebrow}>Choose your path</p>
        <h2>Work your way.</h2>
        <div className={styles.workGrid}>
          <article className={styles.workCard}><span className={styles.workIcon} aria-hidden="true">✈</span><h3>Travel nursing</h3><p>Explore contract-based work and tell us where you want your nursing career to take you.</p><Link href="/nurses#signup">Explore travel opportunities →</Link></article>
          <article className={styles.workCard}><span className={styles.workIcon} aria-hidden="true">◷</span><h3>Per diem nursing</h3><p>Express interest in local shifts that fit your availability and experience.</p><Link href="/nurses#signup">Explore per diem opportunities →</Link></article>
        </div>
      </section>
      <div className={styles.focusBand}><div className={styles.shell}><Specialties /></div></div>
      <section className={styles.shell + " " + styles.stepsSection}>
        <p className={styles.eyebrow}>Your next step</p><h2>Getting started is simple.</h2>
        <div className={styles.stepsGrid}>{steps.map(([number,title,body])=><article key={number}><span>{number}</span><h3>{title}</h3><p>{body}</p></article>)}</div>
        <Link href="/nurses#signup" className={styles.primary}>Join Stat Workforce</Link>
      </section>
      <section className={styles.founderBand}><div className={styles.shell + " " + styles.founderGrid}><div><p className={styles.eyebrow}>Our approach</p><h2>Built by a nurse.<br/>Designed for nurses.</h2></div><div><p>Founded by Anthony Brown, RN, CCRN, with bedside experience in intensive care and post-anesthesia recovery. Our goal is transparent compensation, clinical standards and responsive communication.</p><Link href="/about" className={styles.secondary}>About Stat Workforce</Link></div></div></section>
      <section className={styles.shell + " " + styles.opportunityPanel}><div><p className={styles.eyebrow}>For healthcare facilities</p><h2>Looking for healthcare staff?</h2><p>Discuss anticipated coverage needs and vendor onboarding with Stat Workforce.</p></div><Link href="/hospitals#inquiry" className={styles.primary}>Request staffing →</Link></section>
    </>
  );
}
