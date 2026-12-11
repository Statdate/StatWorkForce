import styles from "./staffing.module.css";

const specialties = [
  { name: "PACU", description: "Post-anesthesia monitoring and recovery after surgery.", status: "initial" },
  { name: "PreOp", description: "Preoperative assessment and preparation before surgery.", status: "initial" },
  { name: "ICU", status: "future" },
  { name: "Telemetry", status: "future" },
  { name: "Med-Surg", status: "future" },
] as const;

export function Specialties() {
  const initial = specialties.filter((specialty) => specialty.status === "initial");
  const future = specialties.filter((specialty) => specialty.status === "future");

  return (
    <section className={styles.specialties} aria-labelledby="specialties">
      <h2 id="specialties">Our initial specialty focus</h2>
      <ul>
        {initial.map(({ name, description }) => (
          <li key={name}><h3>{name}</h3><p>{description}</p></li>
        ))}
      </ul>
      <p className={styles.specialtyNote}>Planned future specialties (not currently available) include {future.map(({ name }) => name).join(", ")}.</p>
    </section>
  );
}


const serviceLines = [
  { name: "Scheduled per diem", description: "Planned individual shifts for advance-booked supplemental nursing coverage." },
  { name: "Local contracts", description: "Planned fixed-term assignments for nurses working within their local area." },
  { name: "Travel nursing", description: "Planned fixed-term travel assignments with clearly explained compensation and eligibility requirements." },
] as const;

export function ServiceLines() {
  return (
    <section className={styles.specialties} aria-labelledby="service-lines">
      <h2 id="service-lines">Three planned staffing services</h2>
      <ul>
        {serviceLines.map(({ name, description }) => (
          <li key={name}><h3>{name}</h3><p>{description}</p></li>
        ))}
      </ul>
      <p className={styles.specialtyNote}>We are preparing to launch with advance-scheduled PACU and PreOp coverage. Availability, pay and eligibility will be confirmed for each approved assignment. We do not yet offer emergency or guaranteed coverage.</p>
    </section>
  );
}
