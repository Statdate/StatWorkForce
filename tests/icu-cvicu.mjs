import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import * as questionBank from "../src/lib/skills.ts";
const {skills,sections,latestRevision,supportsRevision,newSkillAssessment,assessmentTitle,sectionStart,sectionForItem,specialties}=questionBank.default??questionBank;
const original=skills("ICU",1);
assert.equal(original.length,80);
assert.equal(original[0],"Organ system assessment");
assert.equal(original.at(-1),"Step-down readiness");
assert.equal(latestRevision("ICU"),2);
const groups=sections("ICU",2);
const revised=skills("ICU",2);
assert.equal(groups.length,14);
assert.equal(revised.length,145);
assert.equal(new Set(revised).size,revised.length);
assert.ok(revised.length<=150); // Server and mobile API validation limits
for(const value of ["ECMO circuit","Impella","epicardial","renal replacement","NIH Stroke Scale","MEDITECH","Barcode"]){
  assert.ok(revised.some(item=>item.toLowerCase().includes(value.toLowerCase())),value);
}
assert.ok(assessmentTitle("ICU",1).includes("original"));
assert.ok(assessmentTitle("ICU",2).includes("CVICU"));
for(const [code] of Object.entries(specialties)){
  const draft=newSkillAssessment(code);
  assert.equal(draft.revision,code==="ICU"?2:1);
  assert.equal(draft.ratings.length,skills(code,draft.revision).length);
  assert.ok(draft.ratings.every(v=>v===-1));
  assert.ok(supportsRevision(code,draft.revision));
  assert.equal(supportsRevision(code,3),false);
}
assert.equal(supportsRevision("PACU",2),false);
assert.deepEqual(skills("ICU",3),[]);
for(let i=0;i<groups.length;i++){
  const start=sectionStart(groups,i);
  for(let j=0;j<groups[i].items.length;j++){
    assert.equal(sectionForItem(groups,start+j),i);
    assert.equal(revised[start+j],groups[i].items[j]);
  }
}
assert.equal(sectionForItem(groups,-1),groups.length-1);
const migration=readFileSync(new URL("../prisma/migrations/20261220085500_icu_cvicu_revision/migration.sql",import.meta.url),"utf8");
assert.match(migration,/array_fill\(-1, ARRAY\[145\]\)/);
assert.match(migration,/cardinality\("ratings"\) = 80/);
assert.match(migration,/"closedAt" IS NULL AND "submittedAt" IS NULL/);
assert.match(migration,/IS DISTINCT FROM -1/);
console.log("ICU/CVICU revisions, coverage, assignment lengths, navigation and migration guards passed.");
