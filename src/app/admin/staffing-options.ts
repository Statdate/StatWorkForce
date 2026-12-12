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

export { parsePacificTime } from "@/lib/shift-time";
