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
      <p className={styles.specialtyNote}>Specialties under consideration for future expansion include {future.map(({ name }) => name).join(", ")}.</p>
    </section>
  );
}
