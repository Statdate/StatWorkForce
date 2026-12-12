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

export type Window = {startsAt: Date; endsAt: Date};
export const day = 86400000;
export const localDate = (d: Date) => d.toLocaleDateString("sv-SE", { timeZone: "America/Los_Angeles" });
export const clock = (v: Date) => v.toLocaleTimeString("en-GB",{timeZone:"America/Los_Angeles", hourCycle:"h23", hour:"2-digit", minute:"2-digit"});
export function shiftHours(slot: Window) {
  const overnight = localDate(slot.startsAt)!==localDate(slot.endsAt);
  return clock(slot.startsAt)+"–"+clock(slot.endsAt)+(overnight?" (+1 day)":"")+" PT";
}
export function shift(slot: Window) {
  const date = (d:Date)=>d.toLocaleDateString("en-US",{timeZone:"America/Los_Angeles",month:"short",day:"numeric",weekday:"short",year:"numeric"});
  return date(slot.startsAt)+" · "+shiftHours(slot);
}
export const addDays = (date:string, days:number)=>new Date(Date.parse(date)+days*day).toISOString().slice(0,10);
export function normalizeTime(raw:string) {
  const parts = /^([01]\d|2[0-3]):?([0-5]\d)$/.exec(raw.trim());
  return parts ? parts[1]+":"+parts[2] : "";
}
export function makeWindow(date:string, from:string, to:string) {
  const start=normalizeTime(from), end=normalizeTime(to);
  if (!/^\d{4}-\d\d-\d\d$/.test(date) || !start || !end || start===end) return null;
  const startsAt=parsePacificTime(date+"T"+start);
  if (!startsAt) return null;
  const endsAt=parsePacificTime((end<start ? addDays(date,1) : date)+"T"+end);
  return endsAt && endsAt>startsAt ? {startsAt,endsAt} : null;
}
export const batchLimit = 366;
export function checkDates(dates:string[], start:string, end:string, existing:Window[], now:Date){
  const ready: (Window & {date:string})[] = [];
  const skipped: {date:string; reason:string}[] = [];
  for(const date of [...new Set(dates)].sort()){
    const slot=makeWindow(date,start,end);
    if(!slot) skipped.push({date,reason:"Invalid or ambiguous Pacific time"});
    else if(slot.startsAt<=now) skipped.push({date,reason:"Already started"});
    else if(existing.some(a=>a.startsAt<slot.endsAt && a.endsAt>slot.startsAt)) skipped.push({date,reason:"Overlaps saved hours"});
    else ready.push({date,...slot});
  }
  return {ready,skipped};
}
