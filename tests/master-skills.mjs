import assert from "node:assert/strict";
import {test} from "node:test";
import {createRequire} from "node:module";
import {readFileSync} from "node:fs";
const {require:load}=createRequire(import.meta.url)("tsx/cjs/api");
const {specialties,sections,skills,detailFields,latestRevision,ratingOptions,ratingsValid,fromLegacyMobileRatings,toLegacyMobileRatings,parseAssessmentDetails,untouchedUpgrade,sectionForRating,MAX_SKILL_RATINGS}=load("../src/lib/skills.ts",import.meta.url);
const catalog=JSON.parse(readFileSync(new URL("../src/lib/skill-catalog-2026-12.json",import.meta.url),"utf8"));

test("all 41 master-catalog specialties and 4,810 items resolve to the correct category and exact version",()=>{
  assert.equal(Object.keys(catalog).length,41);
  assert.equal(Object.keys(specialties).length,44);
  let categories=0,items=0,rated=0,fields=0;
  for(const [code,template] of Object.entries(catalog)){
    assert.equal(latestRevision(code),template.revision);
    assert.ok(specialties[code]);
    categories+=template.categories.length;
    const byCategory=sections(code,template.revision);
    const supplemental=detailFields(code,template.revision);
    let offset=0;
    for(const category of template.categories){
      items+=category.items.length;
      const expected=category.items.filter(i=>i.kind==="rating").map(i=>i.label);
      const nonrated=category.items.filter(i=>i.kind!=="rating");
      if(expected.length){
        const found=byCategory.findIndex(s=>s.title===category.title);
        assert.deepEqual(byCategory[found].items,expected);
        expected.forEach((_,i)=>assert.equal(sectionForRating(byCategory,offset+i),found));
        offset+=expected.length;
      }
      assert.deepEqual(supplemental.filter(f=>f.group===category.title).map(f=>[f.label,f.kind,f.key]),nonrated.map(f=>[f.label,f.kind,f.key]));
    }
    assert.equal(new Set(supplemental.map(f=>f.key)).size,supplemental.length);
    const questions=skills(code,template.revision);
    assert.ok(questions.length>0&&questions.length<=MAX_SKILL_RATINGS);
    assert.deepEqual(ratingOptions(code,template.revision).map(o=>o.value),[0,1,2,3,4]);
    const valid=questions.map((_,i)=>i%5);
    assert.ok(ratingsValid(code,template.revision,valid,true));
    assert.equal(ratingsValid(code,template.revision,valid.slice(1),true),false);
    assert.deepEqual(fromLegacyMobileRatings(code,template.revision,toLegacyMobileRatings(code,template.revision,valid)),valid);
    rated+=questions.length;
    fields+=supplemental.length;
  }
  assert.equal(categories,579);
  assert.equal(items,4810);
  assert.equal(rated,4362);
  assert.equal(fields,448);
  assert.ok(skills("OR",latestRevision("OR")).length>150,"large checklists need expanded request validation");
});

test("source has no standalone General RN, PreOp or ambulatory template, so original ones remain available",()=>{
  for(const code of ["RN","PREOP","ASC"]){
    assert.equal(latestRevision(code),1);
    assert.equal(skills(code,1).length,80);
  }
});

test("untouched older drafts can upgrade without losing answers; touched and signed ones cannot",()=>{
  for(const code of ["ICU","PACU","OR","TELE","MEDSURG","ED","GI"]){
    const previous=latestRevision(code)-1;
    const draft={specialty:code,revision:previous,ratings:skills(code,previous).map(()=>-1),pacuDetails:null,closedAt:null,submittedAt:null,approvedAt:null};
    const upgrade=untouchedUpgrade(draft);
    assert.equal(upgrade.revision,latestRevision(code));
    assert.equal(upgrade.ratings.length,skills(code,upgrade.revision).length);
    assert.ok(upgrade.ratings.every(v=>v===-1));
    assert.equal(untouchedUpgrade({...draft,ratings:[3,...draft.ratings.slice(1)]}),null);
    assert.equal(untouchedUpgrade({...draft,pacuDetails:{icuYears:"5"}}),null);
    for(const key of ["closedAt","submittedAt","approvedAt"])assert.equal(untouchedUpgrade({...draft,[key]:new Date()}),null);
    assert.equal(untouchedUpgrade({...draft,ratings:[]}),null);
    assert.equal(untouchedUpgrade({...draft,...upgrade}),null);
  }
});

test("supplemental fields are revision-scoped and do not change credential verification",()=>{
  const revision=latestRevision("PACU"), fields=detailFields("PACU",revision);
  const year=fields.find(f=>f.kind==="years"),cert=fields.find(f=>f.kind==="yesno");
  assert.ok(year&&cert);
  assert.deepEqual(parseAssessmentDetails("PACU",revision,{[year.key]:"5.5",[cert.key]:"yes"}),{[year.key]:"5.5",[cert.key]:"yes"});
  assert.equal(parseAssessmentDetails("PACU",revision,{[year.key]:"99"}),null);
  assert.equal(parseAssessmentDetails("PACU",revision,{[cert.key]:"verified"}),null);
  assert.equal(parseAssessmentDetails("PACU",revision,{icuYears:"5"}),null);
  assert.equal(parseAssessmentDetails("PACU",2,{[year.key]:"5"}),null);
});

test("mobile sends every category and supplemental item without changing score indices",()=>{
  const {mobileQuestionnaire}=load("../src/lib/skills.ts",import.meta.url);
  const {questionnaireCategories,startingCategory,detailError,normalizeDetails}=load("../mobile/src/lib/skills-form.ts",import.meta.url);
  for(const code of Object.keys(specialties)){
    const revision=latestRevision(code);
    const groups=sections(code,revision);
    const ratings=skills(code,revision).map((_,i)=>i===0?-1:i%5);
    const fields=detailFields(code,revision);
    const answers=Object.fromEntries(fields.map(f=>[f.key,f.kind==="years"?"4.5":f.kind==="yesno"?"no":"Example"]));
    const questionnaire=mobileQuestionnaire(code,revision,ratings,answers);
    const categories=questionnaireCategories({sections:groups,ratings,questionnaire});
    assert.deepEqual(categories.map(c=>c.title),catalog[code]?.categories.map(c=>c.title)??groups.map(c=>c.title));
    assert.deepEqual(categories.flatMap(c=>c.questions).map(q=>q.label),skills(code,revision));
    assert.deepEqual(categories.flatMap(c=>c.questions).map(q=>q.index),ratings.map((_,i)=>i));
    assert.deepEqual(categories.flatMap(c=>c.supplemental),fields);
    assert.deepEqual(questionnaire.supplementalResponses,answers);
    assert.equal(detailError(fields,answers),"");
    assert.equal(categories[startingCategory(categories,ratings)].questions[0].index,0);
  }
  const legacy=mobileQuestionnaire("PACU",2,[1,2,3,4],{icuYears:"5",bls:"yes"});
  assert.deepEqual(legacy.options.map(o=>o.value),[1,2,3,4]);
  assert.deepEqual(legacy.ratings,[1,2,3,4]);
  assert.deepEqual(legacy.supplementalResponses,{icuYears:"5",bls:"yes"});
  assert.deepEqual(normalizeDetails({icuYears:" 5.5 ",bls:""}),{icuYears:"5.5"});
  assert.match(detailError(legacy.supplementalFields,{icuYears:"81"}),/0 to 80/);
  assert.match(detailError(legacy.supplementalFields,{bls:"true"}),/Yes or No/);
  assert.deepEqual(questionnaireCategories({sections:[{title:"Old",items:["A","B"]}],ratings:[-1,2]}),[{title:"Old",questions:[{label:"A",index:0},{label:"B",index:1}],supplemental:[]}]);
});

test("new app's canonical protocol requires exact revision; legacy saves still parse",()=>{
  const {mobileSkillSubmissionSchema}=load("../src/lib/mobile-skill-protocol.ts",import.meta.url);
  const base={action:"skills",id:"fake-assigned-id",version:"2026-12-20T00:00:00.000Z",ratings:[-1,2,4],attest:false};
  assert.equal(mobileSkillSubmissionSchema.safeParse(base).success,true);
  assert.equal(mobileSkillSubmissionSchema.safeParse({...base,pacuDetails:{bls:"yes"}}).success,false);
  assert.equal(mobileSkillSubmissionSchema.safeParse({...base,ratingProtocol:"canonical"}).success,false);
  assert.equal(mobileSkillSubmissionSchema.safeParse({...base,ratingProtocol:"canonical",questionnaireRevision:2,pacuDetails:{bls:"yes"}}).success,true);
  assert.equal(mobileSkillSubmissionSchema.safeParse({...base,ratingProtocol:"canonical",questionnaireRevision:2,pacuDetails:{bls:1}}).success,false);
});
