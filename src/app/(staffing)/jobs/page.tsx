import type { Metadata } from "next";
import { jobFilters, type JobSearchParams } from "@/lib/data/public-jobs";
import { JobListings } from "../job-listings";

export const metadata: Metadata = {
  title: "Nursing Jobs | Stat Workforce",
  description: "Search open Stat Workforce travel nursing and per diem assignments by specialty and state.",
};

export default async function Jobs({ searchParams }: { searchParams: Promise<JobSearchParams> }) {
  return <JobListings title="Find nursing jobs" filters={jobFilters(await searchParams)} />;
}
