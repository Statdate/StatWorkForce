import {createRequire} from "node:module";
import assert from "node:assert/strict";
import {test} from "node:test";
const {require:load}=createRequire(import.meta.url)("tsx/cjs/api");
const {skills,sections,latestRevision,ratingOptions,ratingLabel,ratingsValid,sectionForRating,pacuDetailFields,parsePacuDetails,toLegacyMobileRatings,fromLegacyMobileRatings}=load("../src/lib/skills.ts",import.meta.url);

test("PACU v2 covers 97 skills in the 15 reference categories without changing legacy checklists",()=>{
  assert.equal(latestRevision("PACU"),3);
  assert.equal(latestRevision("RN"),1);
  assert.equal(skills("PACU",1).length,96);
  assert.equal(skills("RN",1).length,80);
  assert.equal(sections("PACU",2).length,15);
  assert.deepEqual(sections("PACU",2).map(s=>s.items.length),[11,9,8,4,3,3,2,3,6,2,5,16,9,6,10]);
  assert.equal(skills("PACU",2).length,97);
  assert.equal(new Set(skills("PACU",2)).size,97);
  assert.equal(skills("PACU",99).length,0);
});
test("Variable-sized sections resolve every saved rating to the correct question group",()=>{
  const groups=sections("PACU",2);
  let offset=0;
  groups.forEach((g,i)=>{for(let n=0;n<g.items.length;n++)assert.equal(sectionForRating(groups,offset+n),i);offset+=g.items.length;});
  assert.equal(sectionForRating(groups,11),1);
  assert.equal(sectionForRating(groups,96),14);
});
test("The expanded checklist enforces a four-level scale and full attestation",()=>{
  const ratings=Array(97).fill(3);
  assert.deepEqual(ratingOptions("PACU",2).map(o=>o.value),[1,2,3,4]);
  assert.deepEqual(ratingOptions("PACU",1).map(o=>o.value),[0,1,2,3,4]);
  assert.match(ratingLabel("PACU",2,1),/No experience/);
  assert.ok(ratingsValid("PACU",2,ratings,true));
  ratings[3]=-1;
  assert.ok(ratingsValid("PACU",2,ratings,false));
  assert.equal(ratingsValid("PACU",2,ratings,true),false);
  ratings[3]=0;
  assert.equal(ratingsValid("PACU",2,ratings,false),false);
  assert.equal(ratingsValid("PACU",2,ratings.slice(0,96),false),false);
  assert.ok(ratingsValid("PACU",1,Array(96).fill(0),true));
});
test("Released mobile clients remain compatible with all four canonical v2 ratings",()=>{
  const canonical=[-1,1,2,3,4];
  assert.deepEqual(toLegacyMobileRatings("PACU",2,canonical),[-1,0,2,3,4]);
  assert.deepEqual(fromLegacyMobileRatings("PACU",2,toLegacyMobileRatings("PACU",2,canonical)),canonical);
  assert.deepEqual(fromLegacyMobileRatings("PACU",2,[-1,0,1,2,3,4]),[-1,1,2,2,3,4]);
  assert.deepEqual(fromLegacyMobileRatings("PACU",1,[-1,0,1,2,3,4]),[-1,0,1,2,3,4]);
});
test("Optional experience, EHR and certificate context is validated independently of verified credentials",()=>{
  assert.equal(pacuDetailFields.length,16);
  assert.deepEqual(parsePacuDetails({icuYears:"10.5",bls:"yes",emrConversion:"no",otherEmr1:" Test EHR ",capaCpan:""}),{icuYears:"10.5",bls:"yes",emrConversion:"no",otherEmr1:"Test EHR"});
  assert.equal(parsePacuDetails({icuYears:"-1"}),null);
  assert.equal(parsePacuDetails({icuYears:"999"}),null);
  assert.equal(parsePacuDetails({bls:"verified"}),null);
  assert.equal(parsePacuDetails({unexpected:"x"}),null);
  assert.deepEqual(parsePacuDetails({}),{});
});
