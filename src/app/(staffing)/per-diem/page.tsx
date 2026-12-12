import type { Metadata } from "next";
import { JobListings } from "../job-listings";

export const metadata: Metadata = {
  title: "Per diem nursing jobs | Stat Workforce",
  description: "Explore individual nursing shifts by state and specialty.",
};

export const dynamic = "force-dynamic";

export default function Page() {
  return <JobListings
    title="Per diem nursing jobs"
    description="Explore individual nursing shifts by state and specialty."
    filters={{ specialty: "", state: "", kind: "per-diem" }}
  />;
}
