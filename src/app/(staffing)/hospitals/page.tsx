import type { Metadata } from "next";
import styles from "../staffing.module.css";

export const metadata: Metadata = { title: "For Hospitals | Stat Workforce" };

const specialties = [
  ["Pre-op", "Preoperative assessment and preparation."],
  ["PACU", "Post-anesthesia recovery and monitoring."],
  ["Perioperative", "Nursing support across the surgical care journey."],
];

export default function Hospitals() {
  return (
    <div className={styles.shell}>
      <section className={styles.interior}>
        <div>
          <p className={styles.eyebrow}>For hospitals</p>
          <h1>Plan ahead for surgical staffing.</h1>
          <p className={styles.lede}>We’re developing a focused service for surgical departments in Southern California, with careful screening and a direct point of contact.</p>
        </div>
        <div className={styles.panel}>
          <h2>Discuss future coverage.</h2>
          <p>Tell us about your department, anticipated coverage needs, or vendor onboarding process.</p>
          <a className={styles.primary} href="mailto:support@statworkforce.com?subject=Hospital%20staffing%20inquiry&body=Name%3A%0AHospital%20or%20organization%3A%0ADepartment%3A%0A">Email a staffing inquiry <span aria-hidden="true">↗</span></a>
        </div>
      </section>
      <section className={styles.specialties} aria-labelledby="specialties">
        <h2 id="specialties">Our specialty focus</h2>
        <ul>
          {specialties.map(([name, description]) => <li key={name}><h3>{name}</h3><p>{description}</p></li>)}
        </ul>
      </section>
    </div>
  );
}
