import Link from "next/link";
import { getPublicJobs, jobFilters, matchesJobFilters } from "@/lib/data/public-jobs";
import { JobSearchForm } from "./job-search-form";
import styles from "./staffing.module.css";

const signup = "/nurses#signup";
const startDate = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeZone: "America/Los_Angeles",
});

export async function JobListings({ title, description, filters }: {
  title: string;
  description?: string;
  filters: ReturnType<typeof jobFilters>;
}) {
  const jobs = await getPublicJobs();
  const filtered = Boolean(filters.specialty || filters.state);
  const matches = filtered ? jobs.filter(job => matchesJobFilters(job, filters)) : jobs;
  const noMatches = filtered && matches.length === 0;
  const listings = noMatches ? jobs : matches;

  return (
    <div className={`${styles.shell} ${styles.jobsPage}`}>
      <h1>{title}</h1>
      {description && <p className={styles.jobsIntro}>{description}</p>}
      <div className={styles.careerSearch}>
        <JobSearchForm key={JSON.stringify(filters)} filters={filters} />
        {filtered && <Link className={styles.clearFilters} href="/jobs">Clear filters</Link>}
      </div>
      {noMatches && (
        <div className={styles.jobNotice} role="status">
          <strong>No travel contracts match your filters.</strong>
          {jobs.length > 0 && <p>Browse all available travel contracts below or adjust your search.</p>}
        </div>
      )}
      <section className={styles.careerResults} aria-labelledby="jobs-heading">
        <h2 id="jobs-heading">{filtered && !noMatches ? "Matching travel contracts" : "All available travel contracts"}</h2>
        {listings.length === 0 && (
          <div className={styles.emptyJobs}>
            <p>There are no open travel contracts right now. Sign up to hear about future opportunities.</p>
            <Link className={styles.primary} href={signup}>Sign up</Link>
          </div>
        )}
        {listings.map(job => {
          const location = [job.city, job.state].filter(Boolean).join(", ");
          const assignment = "Travel nursing";
          const duration = job.weeks ? job.weeks + (job.weeks === 1 ? " week" : " weeks") : "";
          const hours = job.weeks && job.weeklyHours ? job.weeklyHours + " hours/week" : "";
          return (
            <article key={job.id}>
              <div>
                <h3>{job.specialty} {job.nurseType}</h3>
                <p>{[location, assignment, duration, hours].filter(Boolean).join(" · ")}</p>
                <small>Starts {startDate.format(job.startsAt)}</small>
              </div>
              <div className={styles.jobActions}>
                <Link className={styles.primary} href={`/nurses?job=${encodeURIComponent(job.id)}#signup`}>Apply</Link>
                <Link className={styles.secondary} href={`/login/staff?job=${encodeURIComponent(job.id)}`}>Sign in</Link>
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
}
