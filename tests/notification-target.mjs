import test from "node:test";
import assert from "node:assert/strict";
import {notificationTarget} from "../src/lib/notification-target.ts";
import {brandedEmail} from "../src/lib/email-layout.ts";

test("links match the web page and app section, including historical notices",()=>{
  for(const [title,payload,section,href] of [
    ["New shift",{requestId:"shift1"},"job","/worker?job=shift1"],
    ["Punch correction",{requestId:"shift1"},"clock","/worker/timecards?shift=shift1"],
    ["Renew license",{credentialId:"rn1"},"credentials","/worker/credentials#credential-rn1"],
    ["Skills checklist",null,"skills","/worker/skills"],
    ["New employee document",{kind:"PAY_STATEMENT",portalId:"abc"},"documents","/worker/portal/pay#portal-abc"],
    ["New employee document",null,"documents","/worker/portal/resources#documents"],
    ["Your expense request was updated",{portalId:"claim"},"requests","/worker/portal/reimbursements#portal-claim"],
    ["Your help request was updated",null,"requests","/worker/portal/help"],
    ["Deadline",null,"tasks","/worker/portal/tasks"]
  ]){
    const result=notificationTarget({title,payload,type:"GENERAL"});
    assert.equal(result.section,section);
    assert.equal(result.href,href);
  }
});
test("keep links local and preserve worker role boundaries",()=>{
  const notice={type:"GENERAL",title:"Update",payload:{requestId:"//outside?x",url:"https://example.org"}};
  assert.equal(notificationTarget(notice).href,"/worker");
  assert.equal(notificationTarget({...notice,title:"Expense request"},false).href,"/worker");
  assert.equal(notificationTarget({...notice,type:"MESSAGE_RECEIVED"},false).href,"/worker/messages");
});
test("emails include opaque fallback and dark header",()=>{
  const html=brandedEmail("Example","Hello");
  for(const theme of ["light","dark"])assert.ok(html.includes("/api/brand/"+theme+"/stat-email-logo.png"));
  assert.match(html,/prefers-color-scheme: dark/);
  assert.match(html,/class="sw-dark"[^>]+display:none/);
});
