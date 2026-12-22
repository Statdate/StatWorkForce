import "./notification-target.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import {dateFromInput,expenseCents,nextStatuses,usd} from "../src/lib/employee-portal.ts";
test("expense amounts are positive exact cents",()=>{
  assert.equal(expenseCents("12.34"),1234);
  for(const value of ["0","-1","1.001","1e2","100001",""])assert.equal(expenseCents(value),null);
  assert.equal(usd(1234),"$12.34");
});
test("dates must be real calendar dates",()=>{
  assert.equal(dateFromInput("2024-02-29")?.toISOString(),"2024-02-29T00:00:00.000Z");
  for(const value of ["2026-02-29","2026-13-01","12/20/2026",""])assert.equal(dateFromInput(value),null);
});
test("payment is not possible until an expense is approved",()=>{
  assert(!nextStatuses("REIMBURSEMENT","SUBMITTED").includes("PAID"));
  assert(nextStatuses("REIMBURSEMENT","APPROVED").includes("PAID"));
  assert.deepEqual(nextStatuses("REIMBURSEMENT","PAID"),[]);
  assert(!nextStatuses("SUPPORT","REVIEW").includes("PAID"));
  assert.deepEqual(nextStatuses("invalid","APPROVED"),[]);
});
