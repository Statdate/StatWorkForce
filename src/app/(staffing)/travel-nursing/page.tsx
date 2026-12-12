import type { Metadata } from "next";
import { JobListings } from "../job-listings";

export const metadata: Metadata = {
  title: "Travel nursing jobs | Stat Workforce",
  description: "Explore nursing contracts by state and specialty.",
};

export const dynamic = "force-dynamic";

export default function Page() {
  return <JobListings
    title="Travel nursing jobs"
    description="Explore nursing contracts by state and specialty."
    filters={{ specialty: "", state: "", kind: "travel" }}
  />;
}
