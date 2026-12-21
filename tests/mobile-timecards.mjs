import {test} from "node:test";
import assert from "node:assert/strict";
import * as mobileLib from "../mobile/src/lib/timecard-corrections.ts";
import * as sheetLib from "../src/lib/time-sheet.ts";
import * as shiftLib from "../src/lib/shift-time.ts";
const {correctionPayload,fieldAction,pending,total}=mobileLib.default??mobileLib;
const {timeline,worked,valid,stamp,displayTimecardPunch}=sheetLib.default??sheetLib;
const {parsePacificTime}=shiftLib.default??shiftLib;
const at=iso=>new Date(iso);
const date="2026-12-19";
const entry=(time,d=date)=>({date:d,time});
const recorded=[
  {kind:"IN",recordedAt:at("2026-12-20T03:00:00Z")},
  {kind:"MEAL_START",recordedAt:at("2026-12-20T07:30:00Z")},
  {kind:"MEAL_END",recordedAt:at("2026-12-20T08:00:00Z")},
  {kind:"OUT",recordedAt:at("2026-12-20T15:00:00Z")}
];
const labels={IN:"Clock in",OUT:"Clock out",MEAL_START:"Start lunch",MEAL_END:"End lunch"};
const wire=events=>events.map(p=>displayTimecardPunch(p,labels[p.kind]));
const proposal=(payload,approved,submittedAt=at("2026-12-20T17:00:00Z"))=>({
  ...Object.fromEntries(["clockIn","clockOut","mealStart","mealEnd"].map(k=>[k,payload[k]?parsePacificTime(payload[k]):null])),
  approved,submittedAt
});

test("mobile accepts corrections to existing endpoints and omits unchanged fields",()=>{
  const card={punches:wire(timeline(recorded,[]))};
  assert.equal(fieldAction(card,"clockIn"),"Correct ");
  assert.equal(fieldAction(card,"clockOut"),"Correct ");
  assert.equal(fieldAction(card,"mealStart"),"Add missing ");
  assert.equal(fieldAction({punches:[{label:"Clock out"}]},"clockOut"),"Correct "); // older API
  assert.equal(fieldAction({punches:[]},"clockIn"),"Add missing ");
  assert.deepEqual(correctionPayload("shift",{clockOut:entry("07:15","2026-12-20")},"  Forgot to clock out on time  "),{
    action:"late",requestId:"shift",clockOut:"2026-12-20T07:15",reason:"Forgot to clock out on time"
  });
  assert.deepEqual(correctionPayload("shift",{clockIn:entry("18:45"),clockOut:entry("07:15","2026-12-20")},"Correct both"),{
    action:"late",requestId:"shift",reason:"Correct both",clockIn:"2026-12-19T18:45",clockOut:"2026-12-20T07:15"
  });
});

test("mobile rejects missing reason, empty entries, bad dates and non-24-hour times",()=>{
  for(const [entries,reason] of [[{},"reason"],[{clockIn:entry("07:00")},"   "],
    [{clockIn:entry("07:00")},"x".repeat(601)],[{clockIn:entry("24:00")},"reason"],
    [{clockIn:entry("7:00")},"reason"],[{clockIn:entry("07:00","2026-02-30")},"reason"],
    [{clockIn:entry("07:00","")},"reason"]])assert.equal(correctionPayload("shift",entries,reason),null);
});

test("pending and declined corrections never change mobile totals or displayed originals",()=>{
  const payload=correctionPayload("shift",{clockIn:entry("18:45"),clockOut:entry("07:15","2026-12-20")},"Correct both");
  for(const approved of [null,false]){
    const correction=proposal(payload,approved);
    const events=timeline(recorded,[correction]);
    assert.equal(pending({corrections:[correction]}),approved===null);
    assert.equal(total([{ms:worked(events)}]),"11h 30m 0s");
    assert.deepEqual(wire(events),wire(timeline(recorded,[])));
  }
});

test("approval replaces clock endpoints without duplicating punches or changing recorded lunch",()=>{
  const snapshot=structuredClone(recorded);
  const payload=correctionPayload("shift",{clockIn:entry("18:45"),clockOut:entry("07:15","2026-12-20")},"Correct both");
  const events=timeline(recorded,[proposal(payload,true)]);
  const punches=wire(events);
  assert.ok(valid(events));
  assert.deepEqual(punches.map(p=>p.kind),recorded.map(p=>p.kind));
  assert.equal(total([{ms:worked(events)}]),"12h 0m 0s");
  assert.deepEqual(recorded,snapshot);
  assert.equal(punches[0].originalTime,stamp(recorded[0].recordedAt));
  assert.equal(punches[3].originalTime,stamp(recorded[3].recordedAt));
  assert.ok(punches[0].late&&punches[3].late);
  assert.deepEqual(punches.slice(1,3),wire(timeline(recorded,[])).slice(1,3));
});

test("one-sided and later corrections keep the original device time and first meal",()=>{
  const initial=proposal(correctionPayload("shift",{clockIn:entry("18:45")},"Earlier start"),true);
  const later=proposal(correctionPayload("shift",{clockIn:entry("18:30")},"Second correction"),true,at("2026-12-20T18:00:00Z"));
  const events=timeline(recorded,[later,initial]);
  assert.equal(total([{ms:worked(events)}]),"12h 0m 0s");
  assert.equal(wire(events)[0].originalTime,stamp(recorded[0].recordedAt));
  assert.equal(wire(events).at(-1).originalTime,null);
  const invalid=proposal(correctionPayload("shift",{clockOut:entry("22:00")},"Incorrect out"),true);
  assert.equal(valid(timeline(recorded,[invalid])),false);
  assert.equal(worked(timeline(recorded,[invalid])),null);
});

test("missing second meal is additive; incomplete shifts and seconds are counted correctly",()=>{
  const payload=correctionPayload("shift",{mealStart:entry("03:00","2026-12-20"),mealEnd:entry("03:30","2026-12-20")},"Missing second lunch");
  const events=timeline(recorded,[proposal(payload,true)]);
  assert.equal(events.length,6);
  assert.ok(valid(events));
  assert.equal(total([{ms:worked(events)}]),"11h 0m 0s");
  assert.equal(total([{ms:worked(events)},{ms:null},{ms:125500},{ms:500}]),"11h 2m 6s");
  assert.equal(worked(timeline(recorded.slice(0,-1),[])),null);
});
