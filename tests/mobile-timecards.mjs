import {test} from "node:test";
import assert from "node:assert/strict";
import * as mobile from "../mobile/src/lib/timecard-corrections.ts";
import * as sheet from "../src/lib/time-sheet.ts";
import * as shift from "../src/lib/shift-time.ts";
const {buildCorrectionRequest,correctionEntryLabel,pendingCorrection,timecardTotal}=mobile.default??mobile;
const {timeline,worked,valid}=sheet.default??sheet;
const {parsePacificTime}=shift.default??shift;

const at=s=>parsePacificTime(s);
const start="2026-12-18", end="2026-12-19";
const raw=[
  ["IN",start+"T19:00"],["MEAL_START",start+"T23:30"],["MEAL_END",end+"T00:00"],
  ["MEAL_START",end+"T03:00"],["MEAL_END",end+"T03:15"],["OUT",end+"T07:00"]
].map(([kind,time])=>({kind,recordedAt:at(time)}));
raw[0].recordedAt=new Date(+raw[0].recordedAt+15000);
raw[5].recordedAt=new Date(+raw[5].recordedAt+45000);
const labels={IN:"Clock in",OUT:"Clock out",MEAL_START:"Start lunch",MEAL_END:"End lunch"};
const card=(events,corrections=[])=>({requestId:"overnight",workerId:"staff",name:"Fixture",facility:"Fixture",unit:"PACU",when:"Overnight",state:events.at(-1)?.kind==="OUT"?"Completed":"Clocked in",week:"2026-12-14",actions:[],
  punches:events.map(p=>({label:labels[p.kind],time:p.recordedAt.toISOString(),late:p.late,originalTime:p.originalTime?.toISOString()??null})),ms:worked(events),corrections});
const entry=(date,time)=>({date,time});
const edit={clockIn:entry(start,"18:45"),clockOut:entry(end,"07:15")};
const request=(body,approved,submittedAt)=>({approved,submittedAt,clockIn:body.clockIn?at(body.clockIn):null,clockOut:body.clockOut?at(body.clockOut):null,mealStart:body.mealStart?at(body.mealStart):null,mealEnd:body.mealEnd?at(body.mealEnd):null});

test("mobile distinguishes endpoint corrections and missing meal entries",()=>{
  const c=card(timeline(raw,[]));
  assert.equal(correctionEntryLabel(c,"clockIn"),"Correct clock in");
  assert.equal(correctionEntryLabel(c,"clockOut"),"Correct clock out");
  assert.equal(correctionEntryLabel(c,"mealStart"),"Add missing lunch out");
  assert.equal(correctionEntryLabel({...c,punches:[]},"clockIn"),"Add missing clock in");
  const before=structuredClone(c);
  assert.deepEqual(buildCorrectionRequest(c,edit,"  Correct both times  "),{action:"late",requestId:c.requestId,reason:"Correct both times",clockIn:start+"T18:45",clockOut:end+"T07:15"});
  assert.deepEqual(buildCorrectionRequest(c,{clockOut:edit.clockOut},"Clock out"),{action:"late",requestId:c.requestId,reason:"Clock out",clockOut:end+"T07:15"});
  assert.deepEqual(buildCorrectionRequest(c,{mealStart:entry(start,"22:00"),mealEnd:entry(start,"22:30")},"Missed meal punches"),{action:"late",requestId:c.requestId,reason:"Missed meal punches",mealStart:start+"T22:00",mealEnd:start+"T22:30"});
  assert.deepEqual(c,before);
});

test("mobile blocks blank reason, invalid/incomplete fields and a second pending request",()=>{
  const c=card(timeline(raw,[]));
  for(const [entries,reason] of [[{},"reason"],[edit,"  "],[edit,"x".repeat(601)],[{clockIn:entry("","18:45")},"reason"],[{clockIn:entry("2026-02-30","18:45")},"reason"],[{clockOut:entry(end,"24:00")},"reason"],[{clockOut:entry(end,"7:00")},"reason"],[{clockOut:entry(end,"07:60")},"reason"]]){
    assert.equal(buildCorrectionRequest(c,entries,reason),null);
  }
  const waiting={...c,corrections:[{approved:null}]};
  assert.equal(pendingCorrection(waiting),true);
  assert.equal(buildCorrectionRequest(waiting,edit,"reason"),null);
  for(const approved of [true,false])assert.ok(buildCorrectionRequest({...c,corrections:[{approved}]},edit,"reason"));
});

test("mobile totals follow approval of one or both endpoints, preserving two overnight meals and originals",()=>{
  const before=structuredClone(raw);
  const c=card(timeline(raw,[]));
  assert.equal(timecardTotal([c]),"11h 15m 30s");
  const body=buildCorrectionRequest(c,edit,"Correct both punches");
  const first=request(body,true,new Date("2026-12-19T19:00Z"));
  for(const approved of [false,null]){
    const events=timeline(raw,[{...first,approved}]);
    assert.equal(timecardTotal([card(events)]),timecardTotal([c]));
    assert.deepEqual(events,timeline(raw,[]));
  }
  const changed=timeline(raw,[first]);
  assert.equal(valid(changed),true);
  assert.equal(changed.length,raw.length);
  assert.equal(timecardTotal([card(changed)]),"11h 45m 0s");
  assert.deepEqual(changed[0].originalTime,raw[0].recordedAt);
  assert.deepEqual(changed.at(-1).originalTime,raw.at(-1).recordedAt);
  assert.deepEqual(changed.slice(1,-1),timeline(raw,[]).slice(1,-1));
  const later=request(buildCorrectionRequest(card(changed),{clockOut:entry(end,"07:30")},"Clock out only"),true,new Date("2026-12-19T20:00Z"));
  const latest=timeline(raw,[later,first]); // not in submission order
  assert.equal(timecardTotal([card(latest)]),"12h 0m 0s");
  assert.deepEqual(latest.at(-1).originalTime,raw.at(-1).recordedAt);
  assert.deepEqual(raw,before);
  assert.equal(valid(timeline(raw,[{...first,clockOut:at(end+"T02:00")}])),false);
});

test("mobile total adds exact completed-shift milliseconds without counting incomplete shifts",()=>{
  const c=card(timeline(raw,[]));
  const incomplete=card(timeline(raw.slice(0,-1),[]));
  assert.equal(incomplete.ms,null);
  assert.equal(timecardTotal([c,incomplete,{...c,ms:1500},{...c,ms:1500}]),"11h 15m 33s");
});
