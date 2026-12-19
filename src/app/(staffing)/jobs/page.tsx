import type { Metadata } from "next";
import { jobFilters, type JobSearchParams } from "@/lib/data/public-jobs";
import { JobListings } from "../job-listings";

export const metadata: Metadata = {
  title: "Travel nursing contracts | Stat Workforce",
  description: "Search open Stat Workforce travel nursing contracts by specialty and state.",
};

export default async function Jobs({ searchParams }: { searchParams: Promise<JobSearchParams> }) {
  return <JobListings title="Find a travel nursing contract" filters={jobFilters(await searchParams)} />;
}
