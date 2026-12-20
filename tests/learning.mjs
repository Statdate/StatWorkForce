import assert from "node:assert/strict";
import test from "node:test";
import {learningCourses,scoreLearning} from "../src/lib/training-catalog.ts";
import {onboardingKeys} from "../src/lib/onboarding-checks.ts";
import {categoryOf} from "../src/lib/check-catalog.ts";
test("course IDs are unique and map to separate competency checklist items",()=>{
  const keys=learningCourses.map(c=>c.key);
  assert.equal(new Set(keys).size,keys.length);
  for(const c of learningCourses)assert.equal(categoryOf(c.key),3);
  for(const k of keys)assert(onboardingKeys("RN").includes(k),k);
});
test("native training is scored on the server; incomplete, invalid, stale or external submissions cannot pass",()=>{
  for(const course of learningCourses){
    if(course.kind==="external"){assert.equal(scoreLearning(course.key,1,[]),null);continue;}
    const answers=course.questions.map(q=>q.correct);
    assert.deepEqual(scoreLearning(course.key,course.revision,answers),{correct:answers.length,total:answers.length,passed:true});
    const oneWrong=answers.map((a,i)=>i===0?(a+1)%3:a);
    assert.equal(scoreLearning(course.key,course.revision,oneWrong).passed,true);
    const twoWrong=answers.map((a,i)=>i<2?(a+1)%3:a);
    assert.equal(scoreLearning(course.key,course.revision,twoWrong).passed,false);
    for(const bad of [[],answers.slice(1),[...answers,0],[...answers.slice(0,-1),99],answers.map(String),null])assert.equal(scoreLearning(course.key,course.revision,bad),null);
    assert.equal(scoreLearning(course.key,course.revision+1,answers),null);
  }
});
