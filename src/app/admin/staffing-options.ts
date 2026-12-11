export const facilities = {
  "mid-city": { name: "Mid-City Surgical Hospital", city: "Los Angeles" },
  pasadena: { name: "Foothill Regional Hospital", city: "Pasadena" },
  burbank: { name: "Verdugo Community Hospital", city: "Burbank" },
} as const;

export const specialties = ["PACU", "PreOp", "Perioperative", "ICU", "Telemetry", "Med-Surg"] as const;
export type Specialty = (typeof specialties)[number];

export const roster: Record<string, { name: string; specialties: readonly Specialty[] }> = {
  maya: { name: "Maya Chen, RN", specialties: ["PACU", "PreOp"] },
  jordan: { name: "Jordan Ellis, RN", specialties: ["PACU", "Perioperative"] },
  robin: { name: "Robin Carter, RN", specialties: ["PACU", "Perioperative"] },
  quinn: { name: "Quinn Brooks, RN", specialties: ["PreOp", "Med-Surg"] },
  samira: { name: "Samira Patel, RN", specialties: ["PreOp", "Perioperative"] },
  alex: { name: "Alex Rivera, RN", specialties: ["ICU", "Telemetry"] },
  casey: { name: "Casey Morgan, RN", specialties: ["ICU", "Telemetry", "Med-Surg"] },
};

export function canCover(nurseKey: string, specialty: string) {
  return Object.hasOwn(roster, nurseKey) && roster[nurseKey].specialties.some((candidate) => candidate === specialty);
}

const pacificLocal = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
});

export function parsePacificTime(local: string) {
  const asUtc = new Date(local + "Z").getTime();
  if (!Number.isFinite(asUtc)) return null;

  // Pacific time is UTC−7 or UTC−8. A wall time can map to zero or two instants on a DST change.
  const matches = [7, 8].map((hours) => new Date(asUtc + hours * 60 * 60 * 1000))
    .filter((instant) => pacificLocal.format(instant).replace(" ", "T") === local);
  return matches.length === 1 ? matches[0] : null;
}
