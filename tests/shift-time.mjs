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

import * as tracker from "../src/lib/credential-tracker.ts";
import * as layouts from "../src/lib/email-layout.ts";
test("credential windows use Pacific dates, file presence and custom requirements",()=>{
  const {daysLeft,status,milestone,checklist}=tracker.default??tracker;
  const now=new Date("2026-12-20T05:00Z");
  assert.equal(daysLeft(new Date("2026-12-19"),now),0);
  assert.deepEqual([61,60,31,30,14,7,1,0,-5].map(milestone),[undefined,60,60,30,14,7,1,0,-1]);
  assert.deepEqual([61,60,0,-1].map(n=>status(n,"x").tone),["green","yellow","yellow","red"]);
  assert.equal(status(61,null).tone,"red");
  assert.equal(checklist({credentials:[],credentialChecklist:["PALS"]},now).rows[0].name,"PALS");
});
test("branded HTML escapes input, keeps private links intact and has a text alternative",()=>{
  const {brandedEmail,reminderMessage}=layouts.default??layouts;
  const link="https://statworkforce.com/owner/reset#test.token";
  const html=brandedEmail("<script>","<img src=x>\n\n"+link);
  assert.ok(!html.includes("<script>")&&!html.includes("<img src=x>")&&html.includes('href="'+link+'"'));
  const msg=reminderMessage([{label:"BLS",detail:"Due today",urgent:true}]);
  for(const format of [msg.text,msg.html]) assert.match(format,/Due today.*worker\/credentials/s);
});

import * as questionBank from "../src/lib/skills.ts";
test("all ten original revision-one skill sets remain unchanged, with annual renewal",()=>{
  const {skills,sections,specialties,anniversary}=questionBank.default??questionBank;
  const original=["RN","PACU","PREOP","ICU","TELE","MEDSURG","ED","OR","GI","ASC"];
  assert.ok(original.every(code=>Object.hasOwn(specialties,code)));
  for(const key of original){
    assert.equal(skills(key).length,key==="PACU"?96:80);
    assert.ok(sections(key).every(g=>g.items.length===8&&g.items.every(Boolean)));
    assert.equal(new Set(skills(key)).size,skills(key).length);
  }
  assert.equal(anniversary("2028-02-29").toISOString().slice(0,10),"2029-02-28");
});

import * as sheetLib from "../src/lib/time-sheet.ts";
test("weekly timecard uses Pacific dates, actual elapsed time and approved meals",()=>{
  const {worked,duration,timeline,monday,valid}=sheetLib.default??sheetLib;
  const original=[{kind:"IN",recordedAt:new Date("2026-11-01T07:00:00Z")},{kind:"OUT",recordedAt:new Date("2026-11-01T12:00:00Z")}];
  const lunch={clockIn:null,clockOut:null,mealStart:new Date("2026-11-01T08:00:00Z"),mealEnd:new Date("2026-11-01T08:30:00Z"),approved:null};
  assert.equal(monday(original[0].recordedAt),"2026-10-26");
  assert.equal(duration(worked(timeline(original,[lunch]))),"05:00:00");
  assert.equal(duration(worked(timeline(original,[{...lunch,approved:true}]))),"04:30:00");
  assert.equal(worked(original.slice(0,1)),null);
  assert.equal(valid(timeline(original,[{...lunch,approved:true,mealEnd:null}])),false);
});

import * as onboarding from "../src/lib/onboarding-checks.ts";
import * as checks from "../src/lib/check-catalog.ts";
test("new staff bundle uses valid, distinct review tasks and preserves custom credentials",()=>{
  const {onboardingKeys,bundledCredentials}=onboarding.default??onboarding;
  const {categoryOf}=checks.default??checks;
  const {requiredFor}=tracker.default??tracker;
  const keys=onboardingKeys("RN");
  assert.equal(new Set(keys).size,keys.length);
  assert.ok(keys.every(k=>categoryOf(k)>=0));
  assert.ok(!keys.some(k=>k.endsWith("_DECLINATION")||k==="CLEARANCE"));
  assert.ok(!onboardingKeys("RN",["FIT_QUAL","FLU_DECLINATION"]).some(k=>k==="FIT"||k==="FLU"));
  for(const [nurseType,want] of [["RN",["RN_LICENSE","BLS","ACLS","PALS"]],["LVN",["LPN_LICENSE","BLS"]],["CNA",["BLS"]]]){
    const p={nurseType,specialties:["PACU"],credentialChecklist:["AUTO"]};
    assert.deepEqual(requiredFor({...p,credentialChecklist:bundledCredentials(p)}),want);
    assert.deepEqual(bundledCredentials({...p,credentialChecklist:["CCRN"]}),["CCRN",...want]);
  }
});

test("editing one or both endpoints preserves punches, meals and approval order",()=>{
  const {timeline,worked,valid}=sheetLib.default??sheetLib;
  const at=h=>new Date(Date.UTC(2026,11,19,h));
  const raw=["IN","MEAL_START","MEAL_END","OUT"].map((kind,i)=>({kind,recordedAt:at([19,23,24,31][i])}));
  const edit={clockIn:at(18),clockOut:at(32),mealStart:null,mealEnd:null,approved:true,submittedAt:at(33)};
  for(const approved of [null,false])assert.equal(worked(timeline(raw,[{...edit,approved}])),11*3600000);
  const changed=timeline(raw,[edit]);
  assert.equal(changed.length,4);
  assert.equal(worked(changed),13*3600000);
  assert.deepEqual(changed[0].originalTime,at(19));
  assert.deepEqual(raw[3].recordedAt,at(31));
  const later={...edit,clockIn:null,clockOut:at(30),submittedAt:at(34)};
  assert.equal(worked(timeline(raw,[later,edit])),11*3600000);
  assert.equal(worked(timeline(raw,[{...edit,clockOut:null}])),12*3600000);
  assert.ok(!valid(timeline(raw,[{...edit,clockOut:at(22)}])));
});

import * as queue from "../mobile/src/lib/work-queue.ts";
const {requestQueue, offerFirst, historyWeeks}=queue.default??queue;

test("remaining hours and volunteer reviews come first without changing the server order",()=>{
  const base={facility:"West Hospital",unit:"ICU",remaining:1,reviewed:true};
  const volunteer={...base,volunteers:[{name:"Alex Smith",worker:"a"}]};
  const rows=[base,{...base,reviewed:false},volunteer,{...volunteer,started:true},
    {...volunteer,remaining:0},{...volunteer,weeks:13}];
  const original=structuredClone(rows);
  const all=requestQueue(rows,"all","");
  assert.equal(all.volunteerShifts,2);
  assert.equal(all.reviewCount,3);
  assert.deepEqual(all.requests,[rows[3],rows[2],rows[1],rows[0],rows[4],rows[5]]);
  assert.deepEqual(requestQueue(rows,"review","").requests,all.requests.slice(0,3));
  assert.deepEqual(requestQueue(rows,"volunteers"," ICU  smith WEST ").requests,[rows[3],rows[2]]);
  assert.deepEqual(requestQueue(rows,"all","pacu").requests,[]);
  assert.deepEqual(rows,original);
});

test("unanswered offers precede accepted assignments and volunteer requests",()=>{
  const interest={response:{interestedAt:"sent"}};
  const accepted={response:{matchedAt:"sent",acceptedAt:"yes"}};
  const first={id:1,response:{matchedAt:"sent"}},second={id:2,response:{matchedAt:"sent"}};
  assert.deepEqual([interest,accepted,first,second].sort(offerFirst),[first,second,accepted,interest]);
});

test("history weeks are newest first, unique and exclude undated records",()=>{
  assert.deepEqual(historyWeeks([{week:"2026-12-21"},{},{week:"2027-01-04"},{week:"2026-12-21"}]),["2027-01-04","2026-12-21"]);
  assert.deepEqual(historyWeeks([]),[]);
});
