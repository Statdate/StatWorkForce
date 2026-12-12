import { services } from "@/lib/agency";
import type { jobFilters } from "@/lib/data/public-jobs";
import { states } from "@/lib/us-states";
import styles from "./staffing.module.css";

export function JobSearchForm({ filters }: { filters?: ReturnType<typeof jobFilters> }) {
  return (
    <form action="/jobs" method="get">
      <label>
        Specialty
        <select name="specialty" defaultValue={filters?.specialty ?? ""}>
          <option value="">All specialties</option>
          {services.map(specialty => <option key={specialty}>{specialty}</option>)}
        </select>
      </label>
      <label>
        State
        <select name="state" defaultValue={filters?.state ?? ""}>
          <option value="">All states</option>
          {Object.entries(states).map(([code, name]) => (
            <option key={code} value={code}>{name}</option>
          ))}
        </select>
      </label>
      <label>
        Assignment type
        <select name="kind" defaultValue={filters?.kind ?? ""}>
          <option value="">All opportunities</option>
          <option value="travel">Travel nursing</option>
          <option value="per-diem">Per diem</option>
        </select>
      </label>
      <button className={styles.primary} type="submit">Search jobs →</button>
    </form>
  );
}
