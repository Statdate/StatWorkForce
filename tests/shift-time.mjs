import {test} from "node:test";
import assert from "node:assert/strict";
import * as imported from "../src/lib/shift-time.ts";
const {checkDates,makeWindow,normalizeTime,shift}=imported.default??imported;

test("accepts compact or colon 24-hour time with leading zeros",()=>{
  for(const [input,expected] of [["0000","00:00"],["07:00","07:00"],["1815","18:15"],["2359","23:59"]])
    assert.equal(normalizeTime(input),expected);
  for(const input of ["7","7pm","7:00","08:65","2400","13:5","1700 AM"]) assert.equal(normalizeTime(input),"");
});
test("overnight times use Pacific calendar days, including clock changes",()=>{
  assert.equal(makeWindow("2027-02-29","0700","1700"),null);
  assert.equal(makeWindow("2027-03-14","0230","1100"),null);
  assert.equal(makeWindow("2027-11-07","0130","1100"),null);
  assert.equal(makeWindow("2027-12-25","2000","20:00"),null);
  for(const [date,hours] of [["2027-03-13",11],["2027-11-06",13],["2026-12-31",12]]){
    const slot=makeWindow(date,"1900","0700");
    assert.equal((slot.endsAt-slot.startsAt)/3600000,hours);
    assert.ok(shift(slot).endsWith("19:00–07:00 (+1 day) PT"));
  }
  assert.ok(shift(makeWindow("2027-01-01","0000","0800")).endsWith("00:00–08:00 PT"));
});
test("deduplicates dates, skips overlaps and past starts, permits adjacent windows",()=>{
  const existing=[makeWindow("2027-01-03","1830","0700")];
  const now=new Date("2027-01-01T17:00Z");
  const batch=checkDates(["2027-01-01","2027-01-03","2027-01-04","2027-01-04"],"0700","1900",existing,now);
  assert.deepEqual(batch.ready.map(s=>s.date),["2027-01-04"]);
  assert.deepEqual(batch.skipped.map(s=>s.reason),["Already started","Overlaps saved hours"]);
  assert.equal(checkDates(["2027-01-04"],"0630","1430",existing,now).ready.length,0);
});
