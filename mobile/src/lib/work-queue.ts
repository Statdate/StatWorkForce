import type {EmployeeJob, StaffingRequest, Timecard} from "./api";

export function volunteers(r: StaffingRequest) {
  return !r.weeks && r.remaining > 0 ? r.volunteers ?? [] : [];
}

export function requestQueue(rows: StaffingRequest[], mode: "all" | "review" | "volunteers", query: string) {
  const words = query.trim().toLowerCase().split(/\s+/);
  const ranked = rows.map(row => {
    const people = volunteers(row);
    const rank = people.length ? (row.started ? 0 : 1) : row.reviewed ? 3 : 2;
    return {row, people, rank};
  });
  const requests = ranked.filter(({row, people, rank}) => {
    if ((mode === "review" && rank === 3) || (mode === "volunteers" && !people.length)) return false;
    const text = [row.facility, row.city, row.unit, row.specialty, row.role, row.when,
      ...people.map(v => v.name), ...(row.confirmedNames ?? [])].join(" ").toLowerCase();
    return words.every(word => text.includes(word));
  }).sort((a,b) => a.rank - b.rank).map(item => item.row);
  return {
    requests,
    reviewCount: ranked.filter(item => item.rank < 3).length,
    volunteerShifts: ranked.filter(item => item.people.length).length
  };
}

export function offerFirst(a: EmployeeJob, b: EmployeeJob) {
  const rank = (job: EmployeeJob) => job.response?.acceptedAt ? 1 : job.response?.matchedAt ? 0 : 2;
  return rank(a) - rank(b);
}

export function historyWeeks(ended: Timecard[]) {
  return Array.from(new Set(ended.map(c => c.week ?? "").filter(Boolean))).sort().reverse();
}
