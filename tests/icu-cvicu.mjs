import assert from "node:assert/strict";
import {test} from "node:test";
import * as bank from "../src/lib/skills.ts";
const {skills,sections,latestRevision,ratingOptions,ratingsValid,assessmentTitle,sectionForRating,specialties,toLegacyMobileRatings,fromLegacyMobileRatings}=bank.default??bank;
test("ICU/CVICU v2 preserves revision 1 while expanding to 145 skills",()=>{
  assert.equal(skills("ICU",1).length,80);
  assert.equal(skills("ICU",1)[0],"Organ system assessment");
  assert.equal(skills("ICU",1).at(-1),"Step-down readiness");
  assert.equal(latestRevision("ICU"),2);
  const groups=sections("ICU",2), revised=skills("ICU",2);
  assert.equal(groups.length,14);
  assert.equal(revised.length,145);
  assert.equal(new Set(revised).size,145);
  assert.ok(revised.length<=150);
  for(const value of ["ECMO circuit","Impella","epicardial","renal replacement","NIH Stroke Scale","MEDITECH","Barcode"])
    assert.ok(revised.some(item=>item.toLowerCase().includes(value.toLowerCase())),value);
  assert.ok(assessmentTitle("ICU",1).includes("original"));
  assert.ok(assessmentTitle("ICU",2).includes("CVICU"));
  for(const code of Object.keys(specialties)){
    const revision=latestRevision(code);
    assert.equal(revision,code==="ICU"||code==="PACU"?2:1);
    assert.ok(skills(code,revision).length>0);
  }
  assert.deepEqual(skills("ICU",3),[]);
  assert.equal(skills("PACU",2).length,97);
});
test("ICU rating index and section navigation follow variable section sizes",()=>{
  const groups=sections("ICU",2), revised=skills("ICU",2);
  let offset=0;
  groups.forEach((g,i)=>{
    g.items.forEach((item,j)=>{
      assert.equal(sectionForRating(groups,offset+j),i);
      assert.equal(revised[offset+j],item);
    });
    offset+=g.items.length;
  });
  assert.equal(sectionForRating(groups,-1),groups.length-1);
  assert.equal(offset,145);
});
test("ICU retains the 0–4 scale and released mobile wire-format",()=>{
  assert.deepEqual(ratingOptions("ICU",2).map(o=>o.value),[0,1,2,3,4]);
  const ratings=skills("ICU",2).map((_,i)=>i%5);
  assert.ok(ratingsValid("ICU",2,ratings,true));
  assert.equal(ratingsValid("ICU",1,ratings,false),false);
  assert.equal(ratingsValid("ICU",2,ratings.slice(0,80),false),false);
  ratings[0]=-1;
  assert.ok(ratingsValid("ICU",2,ratings,false));
  assert.equal(ratingsValid("ICU",2,ratings,true),false);
  assert.deepEqual(toLegacyMobileRatings("ICU",2,ratings),ratings);
  assert.deepEqual(fromLegacyMobileRatings("ICU",2,ratings),ratings);
});
