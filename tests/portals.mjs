// Run only against the disposable database and bundled site in Verify app.
import { createRequire } from "node:module";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { emailGrant, signGrant } from "../src/lib/owner-grant.mjs";
const { chromium } = createRequire(import.meta.url)("playwright-core");
const url = "http://127.0.0.1:3271";
const email = "owner@example.invalid";
assert.equal(process.env.GITHUB_ACTIONS,"true");
assert.equal(process.env.AGENCY_ADMIN_EMAIL,email);
assert.equal(process.env.DATABASE_URL,"postgresql://postgres:postgres@localhost:5432/statworkforce");
let browser, agency, nurse, client, staffAccess;
const exceptions = [];
const role = (p,kind,name)=>p.getByRole(kind,{name,exact:true});
const button = (p,label)=>role(p,"button",label);
const field = (p,label)=>p.getByLabel(label,{exact:true});
const see = (p,text)=>p.getByText(text).filter({visible:true}).first().waitFor({state:"visible"});
const open = async(p,path)=>{
  const response = await p.goto(url+path,{waitUntil:"load"});
  assert.ok(response.ok(),path+" failed");
  await p.locator("h1").first().waitFor();
  await p.waitForFunction(()=>document.readyState==="complete");
};
async function page(width=1366){
  const p=await browser.newPage({viewport:{width,height:880}});
  p.setDefaultTimeout(9000);
  p.on("pageerror",e=>exceptions.push([new URL(p.url()).pathname,e.name]));
  p.on("response",r=>{if(r.status()>=500)exceptions.push([new URL(r.url()).pathname,r.status()]);});
  return p;
}
async function fits(p){
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),new URL(p.url()).pathname+" has horizontal overflow");
}
const day = offset=>new Date(Date.now()+86400000*offset).toISOString().slice(0,10);
const password=randomUUID();
let currentOwnerPassword=password;
async function login(p,portal,badge,pass){
  await open(p,"/login");
  await button(p,portal).click();
  await p.locator('[name=identifier]').fill(badge);
  await field(p,"Password").fill(pass);
  await button(p,"Sign in").click();
  await button(p,"Sign out").waitFor();
}
async function issue(p,label){
  await button(p,label).click();
  const codes=p.getByRole("status").locator("code");
  await codes.last().waitFor();
  const list=await codes.allTextContents();
  assert.equal(list.length,2);
  return list;
}
before(async()=>{
  browser=await chromium.launch({channel:"chrome",headless:true});
  agency=await page();nurse=await page(375);client=await page(768);
});
after(async()=>{await browser?.close();assert.deepEqual(exceptions,[]);});

test("public searches only show travel contracts, including old per diem searches and fallback results",async()=>{
  const {require:load}=createRequire(import.meta.url)("tsx/cjs/api");
  const {prisma:db}=load("../src/lib/prisma.ts",import.meta.url);
  const p=await page(375);
  const client=await db.agencyHospital.create({data:{facilityName:"Public search fixture "+randomUUID(),status:"APPROVED",isDemo:false}});
  try {
    const startsAt=new Date(day(65)+"T14:00:00Z");
    const data={clientId:client.id,specialty:"PACU",nurseType:"RN",unit:"Fixture",quantity:1,agencyListing:true,startsAt,endsAt:new Date(+startsAt+36000000)};
    const shift=await db.agencyRequest.create({data});
    const travel=await db.agencyRequest.create({data:{...data,weeks:13,weeklyHours:36}});
    await open(p,"/");
    assert.equal(await p.locator('select[name=kind],a[href="/per-diem"]').count(),0);
    for(const path of ["/jobs","/jobs?kind=per-diem","/jobs?specialty=ICU&state=NY","/travel-nursing"]){
      const res=await p.goto(url+path);
      assert.equal(res.status(),200);
      const html=await res.text();
      assert(!html.includes(shift.id));
      assert(html.includes(travel.id));
      assert.equal(await p.locator('select[name=kind]').count(),0);
      await fits(p);
    }
    await open(p,"/jobs?specialty=ICU&state=NY");
    await p.getByRole("link",{name:"Clear filters"}).first().click();
    await p.waitForURL("**/jobs");
    assert.equal(await p.locator("select[name=specialty]").first().inputValue(),"");
    assert.equal(await p.locator("select[name=state]").first().inputValue(),"");
    await p.locator('a[href*="job='+travel.id+'"]').first().click();
    await p.waitForURL("**/nurses?job="+travel.id+"#signup");
    assert.equal(await p.locator('input[name="job"]').first().inputValue(),travel.id);
    await open(p,"/per-diem");
    assert.equal(new URL(p.url()).pathname,"/nurses");
  }finally{
    await p.close();
    await db.agencyRequest.deleteMany({where:{clientId:client.id}});
    await db.agencyHospital.delete({where:{id:client.id}});
    await db.$disconnect();
  }
});

test("public routes, inquiry forms, mobile fit and private dashboard redirect",async()=>{
  const p=await page(360);
  for(const path of ["/","/privacy","/about","/login","/owner/login","/nurses","/hospitals","/contact"]){
    await open(p,path);
    await fits(p);
    if(["/nurses","/hospitals","/contact"].includes(path)){
      if(path==="/nurses")await p.getByText("Ask a question without signing up").click();
      await field(p,"Name").fill("Example "+path.slice(1));
      await field(p.locator("form").filter({has:p.locator("textarea[name=message]")}),"Email").fill("contact@example.invalid");
      await p.locator('textarea[name=message]').fill("Isolated check "+path);
      await p.locator("form").filter({has:p.locator("textarea[name=message]")}).locator("button").first().click();
      await p.waitForURL("**/contact/thanks");
    }
  }
  const logo=await p.request.get(url+"/stat-email-logo.png");
  assert.equal(logo.headers()["content-type"],"image/png");
  await open(p,"/worker/credentials");assert.equal(new URL(p.url()).pathname,"/login/staff");
  await open(p,"/admin/staff?tab=due");assert.equal(new URL(p.url()).pathname,"/owner/login");
  await open(p,"/admin");assert.equal(new URL(p.url()).pathname,"/login");
  await p.close();
});

test("owner setup, sign out, private sign-in, dashboard, leads and action center",async()=>{
  const p=agency;
  await open(p,"/owner/setup");
  await p.getByText("Use a backup owner code").click();
  await p.locator("input[name=code]").fill(signGrant(email,Date.now()));
  await button(p,"Verify code").click();
  await field(p,"New password").fill(password);
  await field(p,"Confirm new password").fill(password);
  await p.getByRole("button",{name:/Save password/}).click();
  await p.waitForURL("**/admin");
  await button(p,"Sign out").click();
  await p.waitForURL("**/owner/login");
  await field(p,"Agency email").fill(email);await field(p,"Password").fill(password);
  await button(p,"Sign in").click();
  await p.waitForURL("**/admin");await see(p,"Hospital requests");
  await open(p,"/admin/inquiries");
  for(const kind of ["contact","hospitals","nurses"])await see(p,"Isolated check /"+kind);
  await role(p,"link","Review in Hospital CRM").click();
  await see(p,"Review the website inquiry");
  assert.equal(await field(p,"Contact email").inputValue(),"contact@example.invalid");
  await open(p,"/admin/action-center");await fits(p);
  await p.setViewportSize({width:375,height:820});
  await p.locator('summary[aria-label="Menu"]').click();
  await role(p,"link","Agency staff").click();
  await p.waitForURL("**/admin/staff");await fits(p);
  await open(p,"/admin");await fits(p);
  await p.setViewportSize({width:1366,height:880});
});

test("CRM creation, editing, follow-up and linked facility login",async()=>{
  const p=agency;
  await open(p,"/admin/hospitals");
  await p.getByText("Add hospital prospect",{exact:true}).click();
  await field(p,"Facility name").fill("Example Recovery Center");
  await field(p,"City").fill("Valencia");
  await field(p,"Follow-up date").fill(day(3));
  await p.getByText(/Facility clearance requirements/).first().click();
  await field(p,"TB screening").check();
  await button(p,"Save hospital").click();
  await see(p,"Hospital record added.");
  const record=p.locator("article").filter({hasText:"Example Recovery Center"});
  const contacts=record.locator(":scope > details > summary");
  assert.equal((await record.innerText()).trim(),"Example Recovery Center");
  await p.setViewportSize({width:375,height:820});
  await contacts.focus();
  await contacts.press("Enter");
  await see(record,"Upcoming requests");
  await fits(p);
  await contacts.click();
  assert.equal(await record.getByText("Upcoming requests",{exact:false}).isVisible(),false);
  await p.setViewportSize({width:1366,height:880});
  await contacts.click();
  await record.getByText("Edit hospital details & contacts").click();
  await field(record,"Staffing contact").fill("Test coordinator");
  await button(record,"Save changes").click();
  await see(p,"Hospital record updated.");
  if(!await record.getByText("Edit hospital details & contacts").isVisible()) await contacts.click();
  await see(p,"Test coordinator");
  const address="coordinator@example.invalid";
  const emailField=field(record,"Hospital login email");
  assert.equal(await emailField.evaluate(e=>e.required),true);
  await emailField.fill(email);
  await button(record,"Create hospital login").click();
  await see(record,"This email is already in use.");
  await emailField.fill(address.toUpperCase());
  const [loginEmail,initialPass]=await issue(p,"Create hospital login");
  assert.equal(loginEmail,address);
  await open(client,"/login");
  assert.equal(await field(client,"Hospital email").getAttribute("type"),"email");
  assert.equal(await client.getByText(/badge/i).count(),0);
  await field(client,"Hospital email").fill(email);
  await field(client,"Password").fill(password);
  await button(client,"Sign in").click();
  await see(client,"Check your email and password.");
  await login(client,"Hospitals",loginEmail.toUpperCase(),initialPass);
  await see(client,"Example Recovery Center");
  await button(client,"Sign out").click();await client.waitForURL("**/login");
  const pass=randomUUID();
  await client.getByText("Forgot your password?",{exact:true}).click();
  await field(client,"Email for password reset").fill(email);
  await button(client,"Email me a reset link").click();
  await see(client,"If this email matches an active hospital account");
  const db=new (createRequire(import.meta.url)("pg").Client)({connectionString:process.env.DATABASE_URL});
  await db.connect();
  try{
    const digest=value=>createHash("sha256").update(value).digest("hex");
    const {id,hospitalId,accountType,passwordHash}=(await db.query('SELECT * FROM "User" WHERE email=$1',[address])).rows[0];
    const version=digest(JSON.stringify([id,hospitalId,accountType,passwordHash]));
    const token="hospital."+randomBytes(32).toString("base64url");
    await db.query(`INSERT INTO "StaffReset" (email,digest,version,"issuedAt") VALUES ($1,$2,$3,now()-interval '31 minutes')`,
      ["hospital:"+address,digest(token),version]);
    async function resetHospital(value){
      await open(client,"/login");
      await open(client,"/login/recover-hospital#"+value);
      await field(client,"New password").fill(pass);
      await field(client,"Confirm new password").fill(pass);
      await button(client,"Save hospital password").click();
    }
    await resetHospital(token);
    await see(client,"This link is invalid or expired.");
    await db.query('UPDATE "StaffReset" SET "issuedAt"=now() WHERE digest=$1',[digest(token)]);
    await resetHospital(token.replace("hospital.","self."));
    await see(client,"This link is invalid or expired.");
    await resetHospital(token);
    await see(client,"Password saved.");
    await resetHospital(token);
    await see(client,"This link is invalid or expired.");
    await login(client,"Hospitals",address,pass);
    await button(client,"Sign out").click();await client.waitForURL("**/login");
  }finally{await db.end();}
  // Exercise the transition from a legacy account without losing its password.
  const {Client}=createRequire(import.meta.url)("pg");
  const legacy=new Client({connectionString:process.env.DATABASE_URL});
  await legacy.connect();
  try{
    const r=await legacy.query('UPDATE "User" SET email=NULL WHERE email=$1 RETURNING id',[address]);
    assert.equal(r.rowCount,1);
  }finally{await legacy.end();}
  await open(p,"/admin/hospitals");await contacts.click();
  await see(record,"Login email needed");
  await emailField.fill(address);await button(record,"Save login email").click();
  await see(record,"Hospital login · "+address);
  await login(client,"Hospitals",address,pass);
  await see(client,"Example Recovery Center");await fits(client);
});

async function activationLink(target){
  const box=field(target,"Private activation link");
  await box.waitFor();
  const invitation=new URL(await box.inputValue());
  assert.equal(invitation.origin,"https://statworkforce.com");
  return invitation.pathname+invitation.hash;
}
async function setup(p,account,pass){
  await field(p,"Staff email").fill(account);
  await field(p,"New password").fill(pass);
  await field(p,"Confirm new password").fill(pass);
  await button(p,"Activate & sign in").click();
}
test("activation checklist mapping, overlap and overrides",()=>{
  const {require:load}=createRequire(import.meta.url)("tsx/cjs/api");
  const {activationSkills}=load("../src/lib/activation-skills.ts",import.meta.url);
  const units=["PACU","PreOp","Perioperative","OR","ICU","Telemetry","Med-Surg","ED","Endoscopy / GI","Ambulatory surgery","Other"];
  assert.deepEqual(activationSkills("RN",units,["AUTO"]),["RN","PACU","PREOP","ICU","TELE","MEDSURG","ED","OR","GI","ASC"]);
  assert.deepEqual(activationSkills("RN",["Perioperative","OR"],["AUTO"]),["RN","PACU","PREOP","OR"]);
  assert.deepEqual(activationSkills("CNA",units,["AUTO"]),[]);
  assert.deepEqual(activationSkills("RN",units,[]),[]);
  assert.deepEqual(activationSkills("RN",units,["ICU","ICU","invalid"]),["ICU"]);
});

test("require staff email, create a single-use invitation, activate and sign in by email",async()=>{
  await open(agency,"/admin/staff");
  await agency.getByText("Add employee",{exact:true}).click();
  await agency.getByText("Check invitation email",{exact:true}).click();
  await button(agency,"Send test email").click();
  await see(agency,"No test email was sent.");
  await field(agency,"First name").fill("Jamie");await field(agency,"Last name").fill("Example");
  staffAccess=["jamie@example.invalid",randomUUID()];
  const [badge,pass]=staffAccess;
  assert.equal(await field(agency,"Staff email").evaluate(e=>e.required),true);
  await field(agency,"Staff email").fill(badge.toUpperCase());
  await button(agency,"Create invitation").click();
  await see(agency,"Select at least one specialty.");
  await field(agency,"PACU").check();await field(agency,"PreOp").check();
  await button(agency,"Create invitation").click();
  const activation=await activationLink(agency);
  await open(nurse,activation);await setup(nurse,badge,pass);await nurse.waitForURL("**/worker");
  await open(nurse,"/worker/skills");
  for(const label of ["General RN","PACU · Phase I & II","Preoperative nursing"])await see(nurse,label);
  await button(nurse,"Sign out").click();await nurse.waitForURL("**/login");
  await open(nurse,activation);await setup(nurse,badge,pass);await see(nurse,"This invitation is invalid");
  await open(agency,"/admin/staff");
  await role(agency,"link","Jamie Example, RN").click();
  await see(agency,"Credential checklist");
  await see(agency,"PACU / PreOp");
  await agency.getByText("Standard onboarding checklist",{exact:true}).click();
  await button(agency,"Add missing onboarding requirements").click();
  await see(agency,"No new requirements to add.");
  await agency.getByText(/Edit requirements/).first().click();
  assert.ok(await field(agency,"PALS").isChecked());
  await button(agency,"Save requirements").click();
  await see(agency,"Credential checklist updated.");
  await fits(agency);
  await field(agency,"Task for employee").fill("Add BLS document");
  await field(agency,"Due").fill(day(6));
  await button(agency,"Add task").click();
  await see(agency,"Staff record updated.");
  await see(agency,"Add BLS document");
  await login(nurse,"Staff",badge,pass);
  await see(nurse,"Add BLS document");await fits(nurse);await nurse.waitForURL("**/worker");
});

test("owner sets, changes and clears employee completion deadlines",async()=>{
  await open(agency,"/admin/staff");
  await role(agency,"link","Jamie Example, RN").click();
  const summary=agency.locator("summary").filter({hasText:"Completion deadlines"});
  await summary.click();
  const pick=async name=>role(agency,"checkbox","Deadline for "+name).check();
  const names=["BLS","Respirator fit testing","General RN"];
  for(const name of names)await pick(name);
  await field(agency,"Complete by").fill(day(8));
  await button(agency,"Set deadline (3)").click();
  await see(agency,"Deadlines saved.");
  const date=new Date(day(8)).toLocaleDateString("en-US",{timeZone:"UTC",dateStyle:"medium"});
  await open(nurse,"/worker");
  assert.equal(await nurse.getByText("Due · "+date,{exact:true}).count(),3);
  await fits(nurse);
  await open(nurse,"/worker/skills");await see(nurse,"Due · "+date);
  await open(nurse,"/worker/credentials");
  await nurse.locator("summary").filter({hasText:"Occupational health"}).click();
  await see(nurse,"Due · "+date);
  await pick("BLS");
  await field(agency,"Complete by").fill(day(-2));
  await button(agency,"Set deadline (1)").click();
  await see(agency,"1 overdue");
  await open(nurse,"/worker");
  await see(nurse,"Overdue ·");
  assert.equal(await nurse.getByText("Due · "+date,{exact:true}).count(),2);
  for(const name of names)await pick(name);
  await button(agency,"Clear selected dates").click();
  await see(agency,"Deadlines cleared.");
  await open(nurse,"/worker");
  // Clearing requirements must leave the independently assigned manual task intact.
  assert.equal(await nurse.getByText(/Overdue ·|Due ·/).count(),1);
  await see(nurse,"Add BLS document");
  assert.equal(await nurse.getByText("Due · "+date,{exact:true}).count(),0);
  assert.equal(await nurse.getByText(/Overdue ·/).count(),0);
  const {require:load}=createRequire(import.meta.url)("tsx/cjs/api");
  const {prisma:db}=load("../src/lib/prisma.ts",import.meta.url);
  assert.equal(await db.staffDeadline.count({where:{worker:{email:staffAccess[0]}}}),0);
  await db.$disconnect();
});

test("upload above 1 MB, renew, replace, detach, soft-delete and restore",async()=>{
  const p=nurse;
  await open(p,"/worker/credentials");
  await button(p,"+ Add credential").click();
  await p.getByRole("combobox").selectOption("BLS");
  await field(p,"Expiration date").fill(day(9));
  const upload=async(name,size)=>p.locator('input[type=file]').setInputFiles({name,mimeType:"application/pdf",buffer:Buffer.concat([Buffer.from("%PDF-1.4\n"),Buffer.alloc(size,32)])});
  await upload("too-large.pdf",10500000);await see(p,"This file exceeds 10 MB.");
  await button(p,"Clear selection").click();
  await upload("example.pdf",1500000);
  await button(p,"Save credential").click();
  await see(p,"example.pdf");
  const document=await role(p,"link","Open PDF").getAttribute("href");
  const file=await p.evaluate(async path=>{const r=await fetch(path);return [r.status,(await r.blob()).size];},document);
  assert.deepEqual(file,[200,1500009]);
  await button(p,"Edit or renew").click();await field(p,"Expiration date").fill(day(120));
  await button(p,"Save changes").click();await p.locator("article").getByText("Current dates · Pending verification",{exact:true}).waitFor();
  await button(p,"Replace file").click();
  await role(p,"dialog","Replace file").waitFor();
  await upload("new.pdf",1200);await see(p,"new.pdf");
  await button(p,"Save file").click();await p.locator("article").getByText("new.pdf").waitFor();
  await button(p,"Remove file").click();await button(p.getByRole("dialog"),"Remove file").click();
  await see(p,"No file attached");
  await button(p,"Delete credential").click();await button(p,"Move to Deleted").click();
  await button(p,"Deleted 1").click();await button(p,"Restore credential").click();
  await button(p,"Restore").click();await see(p,"Credential restored.");await fits(p);
});

test("staff-visible registry request, admin review, provisional match, release and cancellation",async()=>{
  const p=client;
  await open(p,"/hospital");
  await field(p,"Unit").fill("Phase I");
  await field(p,"Shift date").fill(day(12));await field(p,"Start").fill("19:00");await field(p,"End").fill("07:00");
  await button(p,"Submit staffing request").click();await see(p,"Request sent");
  const endpoint=url+"/api/employee";
  const headersFor=async(email,password)=>{
    const login=await fetch(endpoint+"/token",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email,password})});
    assert.equal(login.status,200);
    return {Authorization:"Bearer "+(await login.json()).token,"Content-Type":"application/json"};
  };
  const ownerHeaders=await headersFor(email,password),staffHeaders=await headersFor(...staffAccess);
  const prefs=(headers,body)=>fetch(endpoint+"/admin/settings",{method:"POST",headers,body:JSON.stringify(body)});
  const device="ExpoPushToken[synthetic_owner_test]";
  const status=async()=>await (await prefs(ownerHeaders,{action:"status",device})).json();
  assert.equal((await prefs(staffHeaders,{action:"status"})).status,401);
  assert.equal((await prefs(staffHeaders,{action:"enable",device})).status,401);
  const before=await status();
  assert.equal(before.email,email);
  assert.equal("expoPushToken" in before,false);
  const profile={action:"profile",firstName:"Test",lastName:"Manager",phone:"(661) 555-0101"};
  assert.equal((await prefs(ownerHeaders,{...profile,email:"someone@example.invalid"})).status,400);
  assert.equal((await prefs(staffHeaders,profile)).status,401);
  assert.equal((await prefs(ownerHeaders,{...profile,phone:"not a phone"})).status,400);
  assert.equal((await prefs(ownerHeaders,profile)).status,200);
  assert.equal((await status()).phone,profile.phone);
  assert.equal((await status()).firstName,"Test");
  assert.equal((await prefs(ownerHeaders,{action:"profile",firstName:before.firstName,lastName:before.lastName,phone:before.phone})).status,200);
  assert.equal((await prefs(ownerHeaders,{action:"enable",device:"bad"})).status,400);
  assert.equal((await prefs(ownerHeaders,{action:"enable",device})).status,200);
  assert.equal((await status()).here,true);
  assert.equal((await status()).enabled,true);
  assert.equal((await prefs(ownerHeaders,{action:"disable"})).status,200);
  await fetch(endpoint+"/push",{method:"POST",headers:ownerHeaders,body:JSON.stringify({token:device})});
  assert.equal((await status()).enabled,false);
  assert.equal((await status()).here,false);
  const staffState=async()=>await (await fetch(endpoint,{headers:staffHeaders})).json();
  const initial=await staffState();
  const worker=initial.profile.id;
  for(const name of ["BLS","RN License","ACLS","PALS","Respirator fit testing","MMR titer","Hepatitis B surface antibody","Varicella-zoster","Tdap","Influenza documentation","COVID-19 documentation","TB screening","Criminal background","Fire safety"]){
    const items=initial.checklist.filter(c=>c.name.startsWith(name));
    assert.equal(items.length,1,name);
    assert.ok(!items[0].completed);
  }
  const check=async(headers,extra={})=>fetch(endpoint+"/admin",{method:"POST",headers,body:JSON.stringify({action:"check",key:"MMR_TITER",worker,...extra})});
  assert.equal((await check(staffHeaders)).status,401);
  assert.equal((await check(ownerHeaders)).status,200);
  const pending=await (await fetch(endpoint+"/admin",{headers:ownerHeaders})).json();
  const item=pending.workers.find(w=>w.id===worker).checks.find(c=>c.key==="MMR_TITER");
  assert.ok(!item.completed);
  const completion={id:item.id,version:item.version,date:pending.today};
  assert.equal((await check(staffHeaders,completion)).status,401);
  assert.equal((await check(ownerHeaders,completion)).status,200);
  assert.ok((await staffState()).checklist.some(c=>c.agency&&c.completed&&c.name.includes("MMR titer")));
  const {require:fixture}=createRequire(import.meta.url)("tsx/cjs/api");
  const database=fixture("../src/lib/prisma.ts",import.meta.url).prisma;
  await database.agencyCheck.delete({where:{id:item.id}});
  const board=async()=>await (await fetch(endpoint+"/admin",{headers:ownerHeaders})).json();
  assert.equal((await fetch(endpoint+"/admin",{headers:staffHeaders})).status,401);
  assert.equal((await fetch(endpoint+"/admin",{headers:staffHeaders,method:"POST",body:"{}"})).status,401);
  assert.equal((await fetch(endpoint,{headers:ownerHeaders})).status,401);
  assert.equal((await (await fetch(endpoint+"/identity",{headers:ownerHeaders})).json()).accountType,"ADMIN");
  const beforeEdit=await board();
  const original=beforeEdit.requests.find(r=>r.unit==="Phase I");
  assert.ok(original && beforeEdit.alerts.some(a=>a.title==="New hospital request"));
  const availability=async body=>await (await fetch(endpoint+"/availability",{headers:staffHeaders,method:"POST",body:JSON.stringify(body)})).json();
  const hours={dates:[day(100),day(101),day(100)],start:"1900",end:"0700"};
  const saved=await availability(hours);
  assert.equal(saved.added.length,2);
  assert.equal((await availability(hours)).skipped.length,2);
  const jamie=(await board()).workers.find(w=>w.name==="Jamie Example");
  assert.ok(jamie.hours.some(h=>h.includes("19:00–07:00 (+1 day) PT")));
  for(const remove of saved.added)assert.equal((await availability({remove})).removed,1);
  const action=async(r,body)=>fetch(endpoint+"/admin",{headers:ownerHeaders,method:"POST",body:JSON.stringify({id:r.id,version:r.version,...body})});
  const volunteerAction={action:"confirm",worker:jamie.id};
  assert.equal((await action(original,volunteerAction)).status,409);
  const respond=withdraw=>fetch(endpoint,{method:"POST",headers:staffHeaders,body:JSON.stringify({action:"interest",id:original.id,withdraw})});
  assert.equal((await respond(false)).status,200);
  const volunteerBoard=await board();
  const volunteered=volunteerBoard.requests.find(r=>r.id===original.id);
  assert.ok(volunteerBoard.alerts.some(a=>a.title==="New shift volunteer"&&a.payload?.requestId===volunteered.id));
  assert.deepEqual(volunteered.volunteers,[{worker:jamie.id,name:"Jamie Example"}]);
  assert.equal((await fetch(endpoint+"/admin",{headers:staffHeaders,method:"POST",body:JSON.stringify({...volunteerAction,id:original.id,version:volunteered.version})})).status,401);
  assert.equal((await respond(true)).status,200);
  assert.equal((await action(volunteered,volunteerAction)).status,409);

  await open(p,"/hospital");
  await role(p,"link","Edit request").click();await button(p,"Save changes").waitFor();
  assert.equal(await field(p,"Start").inputValue(),"19:00");
  await field(p,"Start").fill("1830");await button(p,"Save changes").click();await see(p,"Request updated");
  await see(p,"18:30–07:00 (+1 day) PT");
  assert.equal((await action(original,{action:"review"})).status,409);
  await open(nurse,"/worker");
  await role(nurse,"tab","Registry shifts").click();await see(nurse,"Phase I");
  await button(nurse,"Volunteer for this shift").waitFor();
  assert.ok((await staffState()).jobs.some(j=>j.id===original.id));
  await open(agency,"/admin");await see(agency,"18:30–07:00 (+1 day) PT");
  const row=agency.getByRole("link",{name:/Example Recovery Center.*Phase I/});
  assert.equal(await row.getAttribute("aria-expanded"),"false");
  assert.equal(await button(agency,"Match & send offer").count(),0);
  await agency.setViewportSize({width:375,height:820});await fits(agency);
  await row.click();
  const picker=role(agency,"combobox","Choose a nurse");
  await picker.waitFor();assert.equal(await button(agency,"Match & send offer").count(),0);
  await picker.selectOption({label:"Jamie Example, RN"});await button(agency,"Match & send offer").waitFor();await fits(agency);
  await row.click();await button(agency,"Match & send offer").waitFor({state:"detached"});
  await agency.getByRole("link",{name:/Staff available/}).click();await see(agency,"Nurse availability");
  await agency.setViewportSize({width:1366,height:880});
  await open(agency,"/admin");await row.click();
  await agency.getByRole("button",{name:/Mark reviewed/}).click();await see(agency,"Request reviewed. Matching staff can already volunteer.");
  await open(nurse,"/worker");
  await see(nurse,"Phase I");
  await role(agency,"combobox","Choose a nurse").selectOption({label:"Jamie Example, RN"});
  await field(agency,"Availability confirmed with nurse").check();
  await button(agency,"Match & send offer").click();await see(agency,"Match saved.");
  await open(p,"/hospital");await see(p,"0 of 1 accepted · 1 pending");
  assert.equal(await p.getByText(/Jamie Example/).count(),0);
  const {require:load}=createRequire(import.meta.url)("tsx/cjs/api");
  const {processShiftNotices}=load("../src/lib/shift-notices.ts",import.meta.url);
  const {prisma:db}=load("../src/lib/prisma.ts",import.meta.url);
  const deliveries=[];
  const capture=async(to,subject,text)=>{deliveries.push({to,subject,text});return "accepted";};
  await Promise.all([processShiftNotices(capture),processShiftNotices(capture)]);
  assert.equal(deliveries.length,1);
  assert.equal(deliveries[0].to,staffAccess[0]);
  assert.match(deliveries[0].text,/Example Recovery Center/);
  assert.match(deliveries[0].text,/18:30–07:00 .* PT/);
  const link=deliveries[0].text.match(/\/worker[?]job=[a-z0-9]+/)[0];
  await open(nurse,"/worker");await see(nurse,"Response needed");
  await open(nurse,link);await see(nurse,"Response needed");await fits(nurse);
  await button(nurse,"Decline").click();await button(nurse,"Confirm decline").click();
  await see(nurse,"Offer declined.");await processShiftNotices(capture);
  assert.equal(deliveries.length,1);
  await open(agency,"/admin");await row.click();
  await role(agency,"combobox","Choose a nurse").selectOption({label:"Jamie Example, RN"});
  await field(agency,"Availability confirmed with nurse").check();
  await see(agency,"Offer declined");
  await button(agency,"Offer again").waitFor();
  const latest=(await board()).requests.find(r=>r.id===original.id);
  assert.ok(latest.reviewed);
  const offer=await action(latest,{action:"match",worker:jamie.id,confirmed:"yes"});
  assert.match((await offer.json()).message,/Match saved/);
  assert.equal((await action(latest,{action:"match",worker:jamie.id,confirmed:"yes"})).status,409);
  await processShiftNotices(capture);assert.equal(deliveries.length,2);
  await open(nurse,link);await button(nurse,"Accept offer").click();
  await see(nurse,"Clearance incomplete.");
  const restoreFirst=await prepareClearance(original.id);
  await open(nurse,link);await button(nurse,"Accept offer").click();
  await see(nurse,"Offer accepted.");await restoreFirst();assert.equal(await button(nurse,"Accept offer").count(),0);
  await processShiftNotices(async(...args)=>args[0]===email?"connection":capture(...args));
  assert.equal(deliveries.length,3);
  assert.equal(deliveries[2].to,"coordinator@example.invalid");
  assert.match(deliveries[2].text,/Jamie Example accepted/);
  await db.shiftNotice.updateMany({where:{kind:"admin"},data:{nextAttemptAt:new Date(0)}});
  await processShiftNotices(capture);await processShiftNotices(capture);
  assert.equal(deliveries.length,4);assert.equal(deliveries[3].to,email);
  const signedOut=await page(375);
  const reviewLink="/admin?edit="+encodeURIComponent(original.id);
  assert.ok(deliveries[3].text.endsWith("https://statworkforce.com"+reviewLink));
  await open(signedOut,reviewLink);
  await see(signedOut,"Agency admin");
  await field(signedOut,"Agency email").fill(email);
  await field(signedOut,"Password").fill(password);
  await button(signedOut,"Sign in").click();
  await signedOut.waitForURL(url+reviewLink);
  await see(signedOut,"Offer accepted");
  await signedOut.close();
  await open(p,"/hospital");await see(p,"1 of 1 accepted");
  await see(p.locator("article").filter({hasText:"Phase I"}),"Jamie Example, RN");
  assert.ok(!(await p.locator("main").innerText()).includes(staffAccess[0]));
  await open(agency,"/admin");await row.click();await see(agency,"Offer accepted");
  await field(agency,"I’ve coordinated this cancellation").check();
  await button(agency,"Remove match").click();await see(agency,"Match removed.");
  await open(nurse,"/worker");
  await see(nurse,"Phase I");
  await open(p,"/hospital");await p.getByText("Cancel request",{exact:true}).click();
  await button(p,"Confirm cancellation").click();await see(p,"Request cancelled.");
});

async function checkInterest(title,unit,headline){
  const {require:load}=createRequire(import.meta.url)("tsx/cjs/api");
  const {processShiftNotices}=load("../src/lib/shift-notices.ts",import.meta.url);
  const {prisma:db}=load("../src/lib/prisma.ts",import.meta.url);
  const sent=[];
  const capture=async(to,subject,text)=>{sent.push({to,subject,text});return "accepted";};
  await Promise.all([processShiftNotices(capture),processShiftNotices(capture)]);
  const hits=sent.filter(m=>m.text.includes(unit));
  assert.equal(hits.length,1);
  assert.equal(hits[0].to,email);
  assert.ok(hits[0].subject.startsWith(headline)&&hits[0].text.startsWith(headline));
  assert.ok(hits[0].text.includes("/admin?edit="));
  assert.ok(await db.notification.findFirst({where:{title,body:{contains:unit},user:{email}}}));
}
test("travel inquiry, role boundaries, due tasks and retired demo access",async()=>{
  const p=client;
  await open(p,"/hospital?tab=travel");
  await field(p,"Unit").fill("PACU travel");
  await field(p,"Shift date").fill(day(40));await field(p,"Start").fill("07:00");await field(p,"End").fill("19:00");
  await button(p,"Submit staffing request").click();await see(p,"Request sent");
  await open(nurse,"/worker");await role(nurse,"tab","Travel jobs").click();
  await see(nurse,"PACU travel");await see(nurse,"13 weeks · 36 h/week");
  await button(nurse,"Submit interest").click();await see(nurse,"Travel interest sent.");
  await checkInterest("New travel interest","PACU travel","Jamie Example expressed interest");
  await open(agency,"/admin");await agency.getByRole("link",{name:/Example Recovery Center.*Jamie Example.*PACU travel/}).click();
  await agency.locator('optgroup[label="Interested in travel"] option').waitFor({state:"attached"});
  await role(agency,"combobox","Choose a nurse").selectOption({label:"Jamie Example, RN"});
  await field(agency,"Availability confirmed with nurse").check();
  await button(agency,"Match & send offer").click();await see(agency,"Match saved.");
  await open(nurse,"/worker");await see(nurse,"13 weeks · 36 h/week");
  await button(agency,"Remove match").click();await see(agency,"Match removed.");
  await open(agency,"/admin/staff");await field(agency,"Find staff").fill("Jamie");
  await button(agency,"Search").click();await agency.waitForURL("**/admin/staff?q=Jamie");
  await role(agency,"link","Jamie Example, RN").waitFor();
  await open(agency,"/admin/staff?tab=due");await see(agency,"Add BLS document");
  for(const path of ["/admin?mode=demo","/admin/hospitals","/admin/staff?mode=demo"]){
    await open(agency,path);
    assert.doesNotMatch(await agency.locator("body").innerText(),/\bdemo\b/i);
  }
  assert.equal((await agency.goto(url+"/admin/demo")).status(),404);
  await open(nurse,"/admin");assert.equal(new URL(nurse.url()).pathname,"/unauthorized");
  await role(nurse,"link","Back to my dashboard").click();await nurse.waitForURL("**/worker");
  await open(p,"/worker/credentials");assert.equal(new URL(p.url()).pathname,"/unauthorized");
});


test("24-hour calendar, overnight batches, review, overlap, undo, editing and multi-remove",async()=>{
  const p=nurse;
  await open(p,"/worker");
  await role(p,"link","Open availability calendar").click();
  await see(p,"1. Choose dates");
  await p.getByText("Repeat by weekday",{exact:true}).click();
  await field(p,"From").fill(day(10));await field(p,"Through").fill(day(37));
  await button(p,"Mon").click();await button(p,"Thu").click();
  await button(p,"Add matching dates (8)").click();
  await field(p,"Start").fill("2500");await see(p,"Use 0000 through 2359");
  await field(p,"Start").fill("1900");await field(p,"End").fill("0700");
  await field(p,"End").blur();await see(p,"19:00–07:00 (+1 day) PT");await fits(p);
  assert.equal(await field(p,"Start").inputValue(),"19:00");
  assert.equal(await field(p,"End").inputValue(),"07:00");
  await button(p,"Save 8 dates").click();await see(p,"Saved 8 dates.");
  await see(p,"Saved hours (8)");await fits(p);
  const editLink=role(p,"link","Edit").first();
  const oneLine=await editLink.evaluate(el=>{
    const range=document.createRange();
    range.selectNodeContents(el);
    return range.getClientRects().length===1;
  });
  assert.ok(oneLine,"Mobile Edit label wraps");
  await open(agency,"/admin");await agency.getByRole("link",{name:/Staff available/}).click();await see(agency,"19:00–07:00 (+1 day) PT");
  await button(p,"Fri").click();await button(p,"Add matching dates (12)").click();
  await see(p,"8 will be skipped");await button(p,"Save 4 dates").click();
  await see(p,"Saved 4 dates. Skipped 8.");await see(p,"Saved hours (12)");
  await button(p,"Undo last batch (4)").click();await see(p,"Removed 4 dates.");await see(p,"Saved hours (8)");
  await open(p,"/worker/availability");await see(p,"Saved hours (8)");
  await role(p,"link","Edit").first().click();
  await button(p,"Update availability").waitFor();
  assert.equal(await field(p,"Start").inputValue(),"19:00");
  await field(p,"Start").fill("2030");await button(p,"Update availability").click();
  await see(p,"Availability updated.");await see(p,"20:30–07:00 (+1 day) PT");
  await open(p,"/worker/availability");
  for(const box of await p.getByRole("checkbox").all()) await box.check();
  await button(p,"Remove selected (8)").click();await button(p,"Confirm removal").click();
  await see(p,"Saved hours (0)");await fits(p);
});


test("single 24-hour entry, duplicate protection and calendar visibility",async()=>{
  const p=nurse;
  await open(p,"/worker");
  await field(p,"Shift date").fill(day(22));await field(p,"Start").fill("2300");await field(p,"End").fill("0730");
  await see(p,"Ends the next day");await button(p,"Save availability").click();
  await see(p,"Availability shared");await see(p,"23:00–07:30 (+1 day) PT");
  await field(p,"Shift date").fill(day(23));await field(p,"Start").fill("0000");await field(p,"End").fill("0830");
  await button(p,"Save availability").click();await see(p,"These hours overlap");
  await open(p,"/worker/availability");await see(p,"Saved hours (1)");
  await open(agency,"/admin");await agency.getByRole("link",{name:/Staff available/}).click();await see(agency,"23:00–07:30 (+1 day) PT");
  await open(client,"/hospital");
  await field(client,"Unit").fill("Night coverage");
  await field(client,"Shift date").fill(day(22));await field(client,"Start").fill("2300");await field(client,"End").fill("0730");
  await button(client,"Submit staffing request").click();await see(client,"Request sent");
  await open(agency,"/admin");await agency.getByRole("link",{name:/Night coverage/}).click();
  const choices=role(agency,"combobox","Choose a nurse");
  await choices.locator('optgroup[label="Available for this shift"] option').waitFor({state:"attached"});
  await choices.selectOption({label:"Jamie Example, RN"});
  await button(agency,"Match & send offer").waitFor();
  assert.equal(await field(agency,"Availability confirmed with nurse").count(),0);
  await open(p,"/worker?tab=registry");
  await button(p.locator("article").filter({hasText:"Night coverage"}),"Volunteer for this shift").click();
  await see(p,"You volunteered for this shift.");
  await checkInterest("New shift volunteer","Night coverage","Jamie Example volunteered");
  await open(agency,"/admin");
  const volunteerCard=agency.locator("article").filter({hasText:"Night coverage"});
  await see(volunteerCard,"Jamie Example");
  await open(client,"/hospital");
  const coverage=client.locator("article").filter({hasText:"Night coverage"});
  assert.equal(await coverage.getByText(/Jamie Example/).count(),0);
  await button(volunteerCard,"Approve Jamie Example").click();await see(agency,"Clearance incomplete.");
  const noticeDb=createRequire(import.meta.url)("tsx/cjs/api").require("../src/lib/prisma.ts",import.meta.url).prisma;
  assert.ok(await noticeDb.shiftNotice.findFirst({where:{kind:"interest",response:{request:{unit:"Night coverage"}}}}));
  const restoreNight=await prepareClearance(null);
  await open(agency,"/admin");
  await button(volunteerCard,"Approve Jamie Example").click();await see(agency,"Volunteer confirmed.");await restoreNight();
  await open(client,"/hospital");
  await see(coverage,"Jamie Example, RN");
  await open(p,"/worker");await see(p,"Confirmed · Clock in at shift start");
  assert.equal(await button(p,"Accept offer").count(),0);
  const {require:load}=createRequire(import.meta.url)("tsx/cjs/api");
  const {processShiftNotices}=load("../src/lib/shift-notices.ts",import.meta.url);
  const deliveries=[];
  await processShiftNotices(async(to,subject,text)=>{deliveries.push({to,subject,text});return "accepted";});
  assert.equal(deliveries.length,3);
  const confirmation=deliveries.find(d=>d.to===email);
  assert.ok(confirmation.subject.startsWith("Jamie Example confirmed")&&confirmation.text.startsWith("Jamie Example confirmed"));
  assert.ok(deliveries.every(d=>d.text.split("\n\n")[1].split("\n").length===3));
  assert.ok(deliveries.some(d=>d.to===staffAccess[0]&&d.subject.includes("confirmed")));
  await field(agency,"I’ve coordinated this cancellation").check();
  await button(agency,"Remove match").click();await see(agency,"Match removed.");
  await open(client,"/hospital");
  const night=client.locator("article").filter({hasText:"Night coverage"});
  assert.equal(await night.getByText(/Jamie Example/).count(),0);
  await night.getByText("Cancel request",{exact:true}).click();await button(night,"Confirm cancellation").click();await see(client,"Request cancelled.");
  const current=client.getByRole("button",{name:/Current requests/});
  const past=client.getByRole("button",{name:/Past requests/});
  await client.setViewportSize({width:375,height:820});
  assert.equal(await current.getAttribute("aria-expanded"),"true");
  assert.equal(await past.getAttribute("aria-expanded"),"false");
  assert.equal(await night.isVisible(),false);
  await past.click();await see(night,"Cancelled");await fits(client);
  await current.click();await see(night,"Cancelled");
  assert.equal(await current.getAttribute("aria-expanded"),"false");
  await past.click();await night.waitFor({state:"hidden"});
  await current.click();await see(client,"PACU travel");
  assert.equal(await past.getAttribute("aria-expanded"),"false");
  await client.setViewportSize({width:768,height:880});
  const travel=client.locator("article").filter({hasText:"PACU travel"});
  await travel.getByText("Cancel request",{exact:true}).click();
  await button(travel,"Confirm cancellation").click();await travel.waitFor({state:"hidden"});
  await open(p,"/worker");await p.getByText("Remove",{exact:true}).click();
  await button(p,"Confirm removal").click();await see(p,"Availability removed.");
});

test("staff password change and return to the correct dashboard",async()=>{
  const p=nurse;
  await button(p,"Sign out").click();
  await p.waitForURL("**/login");
  await button(p,"Staff").click();
  await button(p,"Change password").click();
  await field(p,"Staff email").fill(staffAccess[0]);
  await field(p,"Current password").fill(staffAccess[1]);
  const updated=randomUUID();
  await field(p,"New password").fill(updated);
  await field(p,"Confirm new password").fill(updated);
  await button(p,"Change password and sign in").click();
  await p.waitForURL("**/worker");await see(p,"Available assignments");
  await button(p,"Sign out").click();await p.waitForURL("**/login");
  staffAccess[1]=updated;
  await login(p,"Staff",staffAccess[0],updated);await see(p,"Available assignments");
});


const candidatePassword=randomUUID();
test("public application, pending status, review, resend and email confirmation",async()=>{
  const p=await page(375),account="candidate@example.invalid",pass=candidatePassword;
  await open(p,"/nurses");
  const form=p.locator("form").filter({has:p.locator("[name=preference]")});
  const travelChoice = role(form,"checkbox","Travel jobs");
  assert.equal(await travelChoice.isChecked(),false);
  assert.equal(await role(form,"checkbox","Registry shifts").isChecked(),false);
  await travelChoice.check();
  await field(form,"PACU").check();await field(form,"ICU").check();
  await field(form,"First name").fill("Jordan");await field(form,"Last name").fill("Sample");
  await field(form,"Email").fill(account);await field(form,"New password").fill(pass);
  await field(form,"Confirm new password").fill(pass+"x");await button(form,"Create account & apply").click();
  await see(p,"passwords don’t match");
  await field(form,"Confirm new password").fill(pass);await button(form,"Create account & apply").click();
  await see(p,"Check application status");await fits(p);
  await open(p,"/login/staff");await field(p,"Staff email").fill(account);await field(p,"Password").fill(pass);
  await button(p,"Sign in").click();await see(p,"Your application is under review");
  await open(p,"/worker");assert.equal(new URL(p.url()).pathname,"/login");
  await open(agency,"/admin");await see(agency,"Review 1 staff application");
  await role(agency,"link","Review 1 staff application →").click();
  await see(agency,"PACU / ICU RN");await see(agency,"Jordan Sample");
  await agency.getByText(/Activation checklists · Automatic · 3/).click();
  const plan=agency.locator("form").filter({hasText:"Save checklist settings"});
  await field(plan,"Choose checklists").check();
  await field(plan,"ICU / Critical care · CVICU").uncheck();
  await button(plan,"Save checklist settings").click();
  await see(agency,"Activation checklists · Custom · 2");
  await button(agency,"Approve & invite").click();
  const old=await activationLink(agency);
  await open(agency,"/admin/staff");
  assert.equal(await button(agency,"Resend invitation").isVisible(),false);
  await agency.getByText(/Applications & invitations/).first().click();
  await button(agency,"Resend invitation").click();
  const latest=await activationLink(agency);assert.ok(old!==latest);
  for(const path of [old,latest]){
    if(path===latest)await open(p,"/login/staff");
    await open(p,path);await field(p,"Staff email").fill(account);await field(p,"Password").fill(pass);
    await button(p,"Activate & sign in").click();
    if(path===old)await see(p,"This invitation is invalid");else await p.waitForURL("**/worker");
  }
  await see(p,"Available assignments");await see(p,"PACU · ICU");
  await open(p,"/worker/skills");await see(p,"General RN");await see(p,"PACU · Phase I & II");
  assert.equal(await p.getByText(/ICU \/ Critical care/).count(),0);
  await open(p,"/worker");
  assert.equal(await role(p,"switch","Travel jobs").getAttribute("aria-checked"),"true");
  assert.equal(await role(p,"switch","Registry shifts").getAttribute("aria-checked"),"false");
  await open(agency,"/admin/staff");
  await role(agency,"link","Jordan Sample, RN").waitFor();await p.close();
  await open(agency,"/admin/staff");await agency.getByText("Add employee",{exact:true}).click();
  await field(agency,"First name").fill("Jordan");await field(agency,"Last name").fill("Sample");
  await field(agency,"PACU").check();
  await field(agency,"Staff email").fill(account.toUpperCase());await button(agency,"Create invitation").click();
  await see(agency,"This email belongs to an existing account");
});

test("switch an existing badge to verified email and preserve tasks and files",async()=>{
  const {Client}=createRequire(import.meta.url)("pg");
  const db=new Client({connectionString:process.env.DATABASE_URL});
  await db.connect();
  const p=await page(375);
  try{
    const row=await db.query('UPDATE "User" SET email=NULL WHERE email=$1 AND "hospitalId"=$2 RETURNING id, "badgeNumber"',[staffAccess[0],"sw-agency-staff"]);
    assert.equal(row.rowCount,1);
    const {badgeNumber,id}=row.rows[0];
    await db.query(`INSERT INTO "StaffEnrollment" (id,email,"firstName","lastName","nurseType",specialty,preference,"tokenHash","expiresAt")
      SELECT $1,$2,'Mismatch',"lastName","nurseType",'PACU','Both','old-link',now()+interval '1 day' FROM "User" WHERE id=$3`,[randomUUID(),staffAccess[0],id]);
    await open(agency,"/admin/staff");
    await agency.getByText("Switch badge login to email",{exact:true}).click();
    await field(agency,"Employee email").fill(staffAccess[0]);
    await button(agency,"Invite to switch").click();
    await see(agency,"Check the name, staff type and invitation");
    await db.query(`UPDATE "StaffEnrollment" SET "firstName"=(SELECT "firstName" FROM "User" WHERE id=$1) WHERE email=$2`,[id,staffAccess[0]]);
    await field(agency,"Employee email").fill(staffAccess[0]);
    await button(agency,"Invite to switch").click();
    const path=await activationLink(agency);
    assert.match(path,/#migrate[.]/);
    const linked=await db.query('SELECT "workerId","tokenHash" FROM "StaffEnrollment" WHERE email=$1',[staffAccess[0]]);
    assert.equal(linked.rows[0].workerId,id);
    assert.notEqual(linked.rows[0].tokenHash,"old-link");
    await open(p,"/login/staff");await button(p,"Use an existing badge").click();
    await field(p,"Staff badge number").fill(badgeNumber);await field(p,"Password").fill(staffAccess[1]);
    await button(p,"Sign in").click();await p.waitForURL("**/worker");
    await button(p,"Sign out").click();await p.waitForURL("**/login");
    // Synthetic recovery grant bound to this invitation and password version.
    const token=randomBytes(32).toString("base64url");
    const recovery="/login/recover-staff#"+token;
    await db.query(`UPDATE "StaffEnrollment" SET "resetDigest"=$1,"resetUntil"=now()+interval '20 minutes',
      "resetVersion"=(SELECT "passwordChangedAt" FROM "User" WHERE id=$2) WHERE "workerId"=$2`,
      [createHash("sha256").update(token).digest("hex"),id]);
    async function recover(password){
      await open(p,recovery);
      await field(p,"New password").fill(password);
      await field(p,"Confirm new password").fill(password);
      await button(p,"Save staff password").click();
    }
    staffAccess[1]=randomUUID();
    await recover(staffAccess[1]);
    await see(p,"Password saved.");
    await open(p,"/login");
    await recover(randomUUID());
    await see(p,"This reset link is invalid or expired.");
    await open(p,path);await field(p,"Staff email").fill(staffAccess[0]);await field(p,"Password").fill(staffAccess[1]);
    await button(p,"Activate & sign in").click();await p.waitForURL("**/worker");
    await see(p,"Add BLS document");
    await open(p,"/worker/credentials");await see(p,"No file attached");
    const result=await db.query('SELECT id FROM "User" WHERE email=$1',[staffAccess[0]]);
    assert.equal(result.rows[0].id,id);
    await button(p,"Sign out").click();await p.waitForURL("**/login");
    await login(p,"Staff",...staffAccess);await see(p,"Add BLS document");
  } finally {await db.end();await p.close();}
});


test("staff self-service, pending review, badge activation, active login and replay",async()=>{
  const {Client}=createRequire(import.meta.url)("pg");
  const db=new Client({connectionString:process.env.DATABASE_URL});
  await db.connect();
  const p=await page(375);
  const [address]=staffAccess;
  const sha=s=>createHash("sha256").update(s).digest("hex");
  const other="pending-recovery@example.invalid";
  async function grant(email,version){
    const token="self."+randomBytes(32).toString("base64url");
    await db.query(`INSERT INTO "StaffReset" (email,digest,version) VALUES ($1,$2,$3)
      ON CONFLICT (email) DO UPDATE SET digest=excluded.digest,version=excluded.version,"issuedAt"=now()`,[email,sha(token),sha(JSON.stringify(version))]);
    return "/login/recover-staff#"+token;
  }
  async function save(path,pass,message){
    await p.goto(url+path); // A change of fragment alone has no HTTP response.
    await field(p,"New password").fill(pass);
    await field(p,"Confirm new password").fill(pass);
    await button(p,"Save staff password").click();
    await see(p,message);
  }
  try{
    await open(p,"/login/staff");
    await p.getByText("Forgot your password?",{exact:true}).click();
    await field(p,"Email for password reset").fill("unknown@example.invalid");
    await button(p,"Email me a reset link").click();
    await see(p,"If this email is eligible");await fits(p);
    const pending=randomUUID();
    await db.query(`INSERT INTO "StaffEnrollment" (id,email,"firstName","lastName","nurseType",specialty,preference,"passwordHash")
      VALUES ($1,$2,'Pending','Example','RN','PACU','Both','old')`,[pending,other]);
    await save(await grant(other,[pending,null,"old",null,null]),randomUUID(),"still awaiting review");
    assert.equal((await db.query('SELECT id FROM "User" WHERE email=$1',[other])).rowCount,0);
    const u=(await db.query('SELECT id,"passwordHash" FROM "User" WHERE email=$1',[address])).rows[0];
    const path=await grant(address,[u.id,u.passwordHash]);
    staffAccess[1]=randomUUID();
    await save(path,staffAccess[1],"Your staff login is ready");
    await open(p,"/login");
    await save(path,randomUUID(),"invalid or expired");
    await login(p,"Staff",...staffAccess);
    await button(p,"Sign out").click();await p.waitForURL("**/login");
    const badge=(await db.query('UPDATE "User" SET email=NULL WHERE id=$1 RETURNING "passwordHash"',[u.id])).rows[0];
    const invite=randomUUID();
    await db.query(`INSERT INTO "StaffEnrollment" (id,email,"firstName","lastName","nurseType",specialty,"workerId","tokenHash","expiresAt")
      VALUES ($1,$2,'Jamie','Example','RN','PACU',$3,'switch',now()+interval '10 minutes')`,[invite,address,u.id]);
    const version=[invite,"switch",null,u.id,badge.passwordHash];
    await save(await grant(address,version),randomUUID(),"invalid or expired");
    await open(agency,"/admin/staff?tab=applications");
    await agency.getByText("Forgot badge password?",{exact:true}).click();
    await button(agency,"Enable self-service for "+address).click();
    await see(agency,"Email recovery enabled.");
    staffAccess[1]=randomUUID();
    await save(await grant(address,version),staffAccess[1],"Your staff login is ready");
    await login(p,"Staff",...staffAccess);
    await see(p,"Add BLS document");
    assert.equal((await db.query('SELECT id FROM "User" WHERE email=$1',[address])).rows[0].id,u.id);
  }finally{
    await db.query('DELETE FROM "StaffEnrollment" WHERE email=$1',[other]);
    await db.end();await p.close();
  }
});

test("assignment tabs, scroll buttons, search, keyboard and phone layout",async()=>{
  const {require:load}=createRequire(import.meta.url)("tsx/cjs/api");
  const {prisma:db}=load("../src/lib/prisma.ts",import.meta.url);
  // The badge migration test rotates this worker's session.
  await login(nurse,"Staff",...staffAccess);
  const hospital=await db.agencyHospital.findFirstOrThrow({where:{facilityName:"Example Recovery Center"}});
  const ids=[];
  try {
    for(let i=0;i<8;i++){
      const startsAt=new Date(day(65+i)+"T14:00:00Z");
      const job=await db.agencyRequest.create({data:{
        agencyListing:true,clientId:hospital.id,specialty:"PACU",nurseType:"RN",quantity:1,unit:"Test recovery "+i,
        startsAt,endsAt:new Date(+startsAt+36000000),...(i===7?{}:{weeks:8,weeklyHours:40}),
      }});
      ids.push(job.id);
    }
    for(const width of [1366,375]){
      await nurse.setViewportSize({width,height:820});
      await open(nurse,"/worker");
      await see(nurse,"7 listings");await fits(nurse);
      assert.equal(await role(nurse,"tab","Travel jobs").getAttribute("aria-selected"),"true");
      assert.equal(await button(nurse,"Volunteer for this shift").count(),0);
      await button(nurse,"Scroll assignments down").click();
      await nurse.waitForFunction(()=>document.getElementById("job-list").scrollTop>40);
      await button(nurse,"Scroll assignments up").click();
      await nurse.waitForFunction(()=>document.getElementById("job-list").scrollTop<2);
      const search=field(nurse,"Search assignments");
      await search.fill("recovery 5");await see(nurse,"1 listing");
      assert.equal(await nurse.locator("#job-list article").count(),1);
      await search.fill("missing unit");await button(nurse,"Clear search").click();await see(nurse,"7 listings");
      await role(nurse,"tab","Travel jobs").press("ArrowRight");await see(nurse,"Test recovery 7");
      assert.equal(await button(nurse,"Submit interest").count(),0);
      await nurse.reload();await see(nurse,"Test recovery 7");await fits(nurse);
      await role(nurse,"tab","My activity").click();await see(nurse,"No upcoming assignments yet.");
    }
    await open(nurse,"/worker?job="+ids[6]);
    assert.match(await nurse.locator("#job-list article").first().innerText(),/Test recovery 6/);
  }finally{
    await db.agencyRequest.deleteMany({where:{id:{in:ids}}});
    await db.$disconnect();
  }
});

test("matching opt-in only, no duplicate alerts, private job link, retry, unsubscribe and cancellation",async()=>{
  const {require:load}=createRequire(import.meta.url)("tsx/cjs/api");
  const {prisma:db}=load("../src/lib/prisma.ts",import.meta.url);
  const {processJobAlerts,queueJobAlerts}=load("../src/lib/job-alerts.ts",import.meta.url);
  const p=await page(375);
  const sent=[];
  const capture=async (email,subject,body)=>{sent.push({email,subject,body});return "accepted";};
  async function post(unit,travel,offset,specialty="PACU"){
    await open(client,travel?"/hospital?tab=travel":"/hospital");
    await field(client,"Unit").fill(unit);
    await client.locator('select[name="specialty"]').selectOption({label:specialty});
    await field(client,"Shift date").fill(day(offset));
    await field(client,"Start").fill("0730");await field(client,"End").fill("1930");
    await client.locator('textarea[name="notes"]').fill("Private note for agency only");
    await button(client,"Submit staffing request").click();await see(client,"Request sent");
    const request=await db.agencyRequest.findFirstOrThrow({where:{unit}});
    assert.equal(request.agencyListing,false);
    const queued=await db.jobAlert.count({where:{requestId:request.id}});
    await queueJobAlerts(db,request);
    assert.equal(await db.jobAlert.count({where:{requestId:request.id}}),queued);
    if(!travel){
      if(unit==="Recovery east"){
        assert.equal(queued,1);
        await open(nurse,"/worker?job="+request.id);
        await see(nurse,unit);
        assert.doesNotMatch(await nurse.locator("body").innerText(),/Private note for agency only/);
      }
      return request;
    }
    const publicJobs=await fetch(url+"/jobs");
    assert.equal(publicJobs.status,200);
    assert.ok(!(await publicJobs.text()).includes(request.id));
    if(unit==="Different specialty"){
      assert.equal(queued,0);
      await open(nurse,"/worker?job="+request.id);
      await see(nurse,"That opening is no longer available");
    }
    return request;
  }
  try{
    await open(nurse,"/worker");
    const registry=role(nurse,"switch","Registry shifts");
    assert.equal(await registry.getAttribute("aria-checked"),"false");
    await registry.click();await see(nurse,"Registry shift alerts are on.");
    await open(nurse,"/worker");assert.equal(await registry.getAttribute("aria-checked"),"true");
    await open(agency,"/admin/staff");await agency.getByText("Job alert subscribers (2)").click();
    await see(agency,"Travel jobs · 1");await see(agency,"Registry shifts · 1");
    await post("Different specialty",true,47,"ED");
    assert.equal(await db.jobAlert.count(),0);
    const job=await post("Recovery east",false,48,"PreOp");
    assert.equal(await db.jobAlert.count(),1);
    await Promise.all([processJobAlerts(capture),processJobAlerts(capture)]);
    await processJobAlerts(capture);
    assert.equal(sent.length,1);assert.equal(sent[0].email,staffAccess[0]);
    assert.match(sent[0].subject,/registry shift/);
    assert.ok(!sent[0].body.includes("Private note"));
    const link="/worker?job="+job.id;
    assert.ok(sent[0].body.includes(link));
    await open(p,link);await field(p,"Staff email").fill(staffAccess[0]);await field(p,"Password").fill(staffAccess[1]);
    await button(p,"Sign in").click();await see(p,"Recovery east");
    assert.equal(await role(p,"tab","Registry shifts").getAttribute("aria-selected"),"true");
    await open(client,"/hospital");
    await role(client.locator("article").filter({hasText:"Recovery east"}),"link","Edit request").click();
    await field(client,"Staff needed").fill("2");
    await button(client,"Save changes").click();await see(client,"Request updated");
    await processJobAlerts(capture);assert.equal(sent.length,1);
    const travel=await post("Travel north",true,49);
    await processJobAlerts(async()=>"connection");
    assert.equal((await db.jobAlert.findFirstOrThrow({where:{requestId:travel.id}})).attempts,1);
    await db.jobAlert.updateMany({where:{requestId:travel.id},data:{nextAttemptAt:new Date(0)}});
    await processJobAlerts(capture);
    assert.equal(sent.length,2);assert.equal(sent[1].email,"candidate@example.invalid");
    assert.match(sent[1].body,/13 weeks/);
    const closed=await post("Cancelled",true,50);
    await db.agencyRequest.update({where:{id:closed.id},data:{closedAt:new Date()}});
    await processJobAlerts(capture);assert.equal(sent.length,2);
    await post("Queued before opt out",false,51);
    await button(p,"Sign out").click();await p.waitForURL("**/login");
    const stop=sent[0].body.match(/\/unsubscribe#[a-f0-9-]+/)[0];
    await open(p,stop);assert.equal(await db.jobSubscription.count(),2);
    await button(p,"Unsubscribe").click();await see(p,"Unsubscribed.");
    await processJobAlerts(capture);assert.equal(sent.length,2);
    assert.equal(await db.jobSubscription.count(),1);
    await open(nurse,"/worker");assert.equal(await registry.getAttribute("aria-checked"),"false");
    await registry.click();await see(nurse,"Registry shift alerts are on.");
    // The old link is still in this tab. Reload the document to reopen it
    // instead of asking Playwright for a response to same-fragment navigation.
    await p.reload();await button(p,"Unsubscribe").click();await see(p,"no longer active");
    assert.equal(await db.jobSubscription.count(),2);
    await registry.click();await see(nurse,"Registry shift alerts are off.");
    await post("No consent",false,52);await processJobAlerts(capture);assert.equal(sent.length,2);
  }finally{await p.close();await db.$disconnect();}
});

test("credential reminders are private, deduplicated and retry independently",async()=>{
  const {require:load}=createRequire(import.meta.url)("tsx/cjs/api");
  const {prisma:db}=load("../src/lib/prisma.ts",import.meta.url);
  const {processCredentialReminders:run}=load("../src/lib/credential-reminders.ts",import.meta.url);
  const worker=await db.user.findFirstOrThrow({where:{email:staffAccess[0]}});
  const demo=await db.user.create({data:{
    hospital:{create:{id:"sw-demo-staff",name:"Retired fixture"}},accountType:"WORKER",firstName:"Test",lastName:"Fixture",
    badgeNumber:"DEMO-RN-01",email:"excluded@example.invalid",passwordHash:worker.passwordHash
  }});
  const ids=[],sent=[],now=new Date("2020-01-01T19:00Z");
  try {
    for(const userId of [worker.id,demo.id]){
      ids.push((await db.credential.create({data:{userId,type:"OTHER",credentialNumber:"sensitive",customName:"private",expirationDate:new Date("2020-01-08")}})).id);
    }
    const capture=async(to,subject,text,html)=>{
      sent.push({to,subject,text,html});
      return sent.length===1?"unsent":"accepted";
    };
    await run(capture,now);await run(capture,now);
    assert.deepEqual(sent.map(m=>m.to),[staffAccess[0],"anthony@statworkforce.com"]);
    assert.match(sent[1].html,/1 credential ·|1 credential<\/strong>/);
    for(const msg of sent) {
      assert.doesNotMatch(msg.text+msg.html,/sensitive|Jamie|private ·/);
      assert.match(msg.html,/stat-email-logo.png/);
    }
    await run(capture,new Date(+now+3600001));
    assert.equal(sent.length,3);assert.equal(sent[2].to,staffAccess[0]);
    await db.credential.update({where:{id:ids[0]},data:{expirationDate:new Date("2020-01-07")}});
    await run(capture,new Date(+now+7200000));assert.equal(sent.length,5);
    await db.credential.update({where:{id:ids[0]},data:{deletedAt:now}});
    await run(capture,new Date("2020-01-08T19:00Z"));assert.equal(sent.length,5);
  } finally {await db.credential.deleteMany({where:{id:{in:ids}}});await db.$disconnect();}
});

test("license without upload, owner verification, HEIC round trip and access restrictions",async()=>{
  await open(nurse,"/worker/credentials");
  const add=async type=>{
    await button(nurse,"+ Add credential").click();
    await nurse.getByRole("combobox").selectOption(type);
    await field(nurse,"Expiration date").fill(day(180));
  };
  await add("RN_LICENSE");await field(nurse,"Expiration date").fill(day(14));await field(nurse,"License number").fill("FICTIONAL-01");
  assert.equal(await nurse.locator("input[type=file]").count(),0);
  await button(nurse,"Save credential").click();await see(nurse,"No upload required");
  await open(agency,"/admin/staff");await role(agency,"link","Jamie Example, RN").click();
  const license=agency.locator("article").filter({hasText:"RN License (Nursing)"});
  await license.getByText("Review & verify").click();
  const dateInput=field(license,"License expiration date");
  assert.equal(await dateInput.inputValue(),day(14));
  await dateInput.fill(day(15));
  await button(license,"Mark verified").click();await see(license,"Confirm the license number");
  await license.getByRole("checkbox").check();
  await button(license,"Mark verified").click();await license.getByText("Verified",{exact:true}).waitFor();await see(license,"Expires in");
  await open(nurse,"/worker/credentials");
  const rn=nurse.locator("article").filter({hasText:"RN License (Nursing)"});
  await see(rn,"Verified");await see(rn,"Expires in");
  await agency.reload();
  await license.getByText("Edit expiration & verify").click();
  assert.equal(await dateInput.inputValue(),day(15));
  await dateInput.fill(day(-3));
  assert.equal(await dateInput.evaluate(el=>el.validity.rangeUnderflow),true);
  await dateInput.fill(day(180));
  await license.getByRole("checkbox").check();
  await button(license,"Save date & verify").click();
  await license.getByText(/Expires in/).waitFor({state:"hidden"});
  await nurse.reload();
  await see(rn,"Verified");
  assert.equal(await rn.getByText(/Expires in/).count(),0);
  await button(rn,"Edit or renew").click();
  assert.equal(await field(nurse,"Expiration date").inputValue(),day(180));
  await field(nurse,"Expiration date").fill(day(210));
  await button(nurse,"Save changes").click();await see(rn,"Pending verification");
  await add("CPAN");
  // A 64x64 solid teal HEIC image.
  const buffer=Buffer.from("AAAAHGZ0eXBoZWljAAAAAG1pZjFoZWljbWlhZgAAAUJtZXRhAAAAAAAAACFoZGxyAAAAAAAAAABwaWN0AAAAAAAAAAAAAAAAAAAAAA5waXRtAAAAAAABAAAAImlsb2MAAAAAREAAAQABAAAAAAFmAAEAAAAAAAAAHAAAACNpaW5mAAAAAAABAAAAFWluZmUCAAAAAAEAAGh2YzEAAAAAwmlwcnAAAACkaXBjbwAAAHhodmNDAQNwAAAAAAAAAAAAHvAA/P34+AAADwNgAAEAGEABDAH//wNwAAADAJAAAAMAAAMAHroCQGEAAQArQgEBA3AAAAMAkAAAAwAAAwAeoCCBBZbqSSmubgIaDAgAAAMACAAAAwAIQGIAAQAHRAHBcrAiQAAAABRpc3BlAAAAAAAAAEAAAABAAAAAEHBpeGkAAAAAAwgICAAAABZpcG1hAAAAAAAAAAEAAQOBAgMAAAAkbWRhdAAAABgoAa8TgOaocNP//VxRX+pWr/0/rrSeb98=","base64");
  await nurse.locator("input[type=file]").setInputFiles({name:"test.HEIC",mimeType:"image/heic",buffer});
  await see(nurse,"test.HEIC");await button(nurse,"Save credential").click();
  const path=await role(nurse,"link","Download file").getAttribute("href");
  for(const p of [nurse,agency]){
    const response=await p.evaluate(async path=>{
      const r=await fetch(path);
      return {status:r.status,type:r.headers.get("content-type"),data:Array.from(new Uint8Array(await r.arrayBuffer()))};
    },path);
    assert.equal(response.status,200);
    assert.equal(response.type,"image/heic");
    assert.deepEqual(Buffer.from(response.data),buffer);
  }
  const other=await page(375);
  try{
    await login(other,"Staff","candidate@example.invalid",candidatePassword);
    for(const p of [client,other]){
      assert.equal(await p.evaluate(async path=>(await fetch(path)).status,path),404);
      await open(p,new URL(agency.url()).pathname);
      assert.equal(new URL(p.url()).pathname,"/unauthorized");
    }
  }finally{await other.close();}
});

test("owner batch availability, facility template, verification and private renewal reminders",async()=>{
  const {require:load}=createRequire(import.meta.url)("tsx/cjs/api");
  const {prisma:db}=load("../src/lib/prisma.ts",import.meta.url);
  const {remindItem,checkRenewals}=load("../src/lib/check-mail.ts",import.meta.url);
  const w=await db.user.findFirstOrThrow({where:{email:staffAccess[0]}});
  const facility=await db.agencyHospital.findFirstOrThrow({where:{facilityName:"Example Recovery Center"}});
  assert.ok(facility.clearanceKeys.includes("TB"));
  await open(agency,"/admin/staff/"+w.id);
  await agency.getByText(/Manage availability/).first().click();
  await agency.getByText("Repeat by weekday",{exact:true}).click();
  await field(agency,"From").fill(day(82));await field(agency,"Through").fill(day(95));
  await button(agency,"Mon").click();await button(agency,"Add matching dates (2)").click();
  await button(agency,"Save 2 dates").click();await see(agency,"Saved 2 dates.");
  await open(nurse,"/worker/availability");await see(nurse,"Saved hours (2)");
  await button(agency,"Undo last batch (2)").click();await see(agency,"Removed 2 dates.");
  await agency.locator("summary").filter({hasText:"Facility-specific requirements"}).first().click();
  await agency.getByText("Apply hospital requirements").click();
  const template=agency.locator("form").filter({hasText:"Apply requirements"});
  await template.getByRole("combobox").selectOption(facility.id);
  await button(template,"Apply requirements").click();await see(template,"Checklist updated.");
  await agency.locator("summary").filter({hasText:"Occupational health"}).first().click();
  const item=agency.locator("article").filter({hasText:"TB screening"}).filter({hasText:"Example Recovery Center"});
  await see(item,"Example Recovery Center");
  await item.locator("summary").click();
  await button(item,"Email reminder").click();await see(item,"Email service unavailable.");
  const check=await db.agencyCheck.findFirstOrThrow({where:{workerId:w.id,key:"TB",facilityId:facility.id}});
  const sent=[],capture=async(...args)=>{sent.push(args);return "accepted";};
  await Promise.all([remindItem(w.id,check.id,capture),remindItem(w.id,check.id,capture)]);
  assert.equal(sent.length,1);assert.equal(sent[0][0],w.email);
  await field(item,"Renew by (optional)").fill(day(5));
  await button(item,"Verify completion").click();await see(item,"Due in");
  await remindItem(w.id,check.id,capture);assert.equal(sent.length,1);
  await checkRenewals(capture,new Date());await checkRenewals(capture,new Date());
  assert.equal(sent.length,3);assert.equal(sent[2][0],"anthony@statworkforce.com");
  assert.doesNotMatch(JSON.stringify(sent),/TB screening|Example Recovery Center|FICTIONAL-01/);
  await open(nurse,"/worker/credentials");await nurse.getByText(/Occupational health/).first().click();
  await see(nurse,"TB screening");await fits(nurse);
  await db.$disconnect();
});

test("agency owner uploads credentials and keeps screening documents private",async()=>{
  const {require:load}=createRequire(import.meta.url)("tsx/cjs/api");
  const {prisma:db}=load("../src/lib/prisma.ts",import.meta.url);
  const worker=await db.user.findFirstOrThrow({where:{email:staffAccess[0]}});
  const endpoint="/api/admin/staff/"+worker.id+"/documents";
  const upload=async text=>agency.locator('input[name="file"]').setInputFiles({name:"example.pdf",mimeType:"application/pdf",buffer:Buffer.from(text)});
  const submit=async()=>button(agency,"Save document").click();
  const doc="%PDF-1.4\nSynthetic training record\n%%EOF";
  const secret="%PDF-1.4\nSynthetic private record\n%%EOF";
  await open(agency,"/admin/staff/"+worker.id);
  await button(agency,"Upload document").click();
  await agency.locator('select[name="choice"]').selectOption("CCRN");
  await field(agency,"Expiration date").fill(day(180));
  await upload("invalid");await submit();await see(agency,"could not be recognized");
  await upload(doc);await submit();await see(agency,"Credential saved.");
  const c=await db.credential.findFirstOrThrow({where:{userId:worker.id,type:"CCRN",deletedAt:null}});
  assert.equal(Buffer.from(c.fileData).subarray(0,8).toString(),"SWF-V001");
  assert.ok(!Buffer.from(c.fileData).includes(doc));
  assert.equal(c.reviewStatus,"pending");assert.ok(c.fileUploadedBy&&c.fileUploadedBy!==worker.id);
  const readFileAs=(page,path)=>page.evaluate(async path=>{
    const response=await fetch(path);
    return {status:response.status,text:await response.text()};
  },path);
  const link="/api/credentials/"+c.id+"/file";
  assert.equal((await readFileAs(nurse,url+link)).text,doc);
  assert.equal((await readFileAs(client,url+link)).status,404);
  await button(agency,"Upload document").click();
  await agency.locator('select[name="choice"]').selectOption(c.id);
  await upload(doc+"\n");
  agency.once("dialog",d=>d.accept());
  await button(agency,"Replace file").click();await see(agency,"Credential saved.");
  assert.equal((await readFileAs(nurse,url+link)).text,doc+"\n");
  const check=await db.agencyCheck.findFirstOrThrow({where:{workerId:worker.id,key:"TB",active:true}});
  const privateForm=async()=>{
    await button(agency,"Upload document").click();
    await agency.locator('select[name="target"]').selectOption("private");
    await agency.locator('select[name="check"]').selectOption(check.id);
    await upload(secret);await submit();
  };
  await privateForm();await see(agency,"Saved privately.");
  const file=await db.staffDocument.findFirstOrThrow({where:{workerId:worker.id,checkId:check.id}});
  assert.equal(file.uploadedBy,c.fileUploadedBy);
  assert.equal(Buffer.from(file.data).subarray(0,8).toString(),"SWF-V001");
  assert.ok(!Buffer.from(file.data).includes(secret));
  const checkNow=await db.agencyCheck.findUniqueOrThrow({where:{id:check.id}});
  assert.equal(+checkNow.updatedAt,+check.updatedAt);
  const path=url+endpoint+"?file="+file.id;
  assert.equal((await readFileAs(agency,path)).text,secret);
  for(const p of [client,nurse]){
    assert.equal((await readFileAs(p,path)).status,403);
    assert.equal(await p.evaluate(async({endpoint,id})=>{
      const body=new FormData();body.set("target","archive");body.set("document",id);
      return (await fetch(endpoint,{method:"POST",headers:{"x-staff-document":"1"},body})).status;
    },{endpoint,id:file.id}),403);
  }
  await privateForm();await see(agency,"already in the private folder");
  await agency.getByText("Private records · 1",{exact:true}).click();
  agency.once("dialog",d=>d.accept());await button(agency,"Archive").click();await see(agency,"File archived.");
  assert.equal((await readFileAs(agency,path)).status,404);
  await db.staffDocument.delete({where:{id:file.id}});
  await db.credential.delete({where:{id:c.id}});
  await db.$disconnect();
});

test("private declinations, grouped email and independent review",async()=>{
  const {require:load}=createRequire(import.meta.url)("tsx/cjs/api");
  const {prisma:db}=load("../src/lib/prisma.ts",import.meta.url);
  const {requestItems}=load("../src/lib/check-mail.ts",import.meta.url);
  const w=await db.user.findFirstOrThrow({where:{email:staffAccess[0]}});
  const profile="/admin/staff/"+w.id;
  const health=agency.locator("details").filter({has:agency.locator("summary").filter({hasText:"Occupational health"})}).first();
  await open(agency,profile);
  await health.locator("summary").first().click();
  await health.getByText("Assign checks",{exact:true}).click();
  await field(health,"Influenza vaccine declination").check();
  await field(health,"COVID-19 vaccine declination").check();
  await button(health,"Add selected checks").click();await see(health,"Checklist updated.");
  const flu=health.locator("article").filter({hasText:"Influenza vaccine declination"});
  await flu.locator("summary").click();
  assert.equal(await button(flu,"Verify completion").count(),0);
  const checks=await db.agencyCheck.findMany({where:{workerId:w.id,key:{endsWith:"_DECLINATION"}}});
  assert.equal(checks.length,2);
  const ids=checks.map(c=>c.id), sent=[];
  const capture=async(...args)=>{sent.push(args);return "accepted";};
  await requestItems(w.id,ids,async()=>"unsent");
  await requestItems(w.id,[...ids,ids[0]],capture);
  await requestItems(w.id,ids,capture);
  assert.equal(sent.length,1);assert.equal(sent[0][0],w.email);
  assert.match(sent[0][2],/2 requested items/);
  assert.doesNotMatch(JSON.stringify(sent),/Influenza|COVID|declination/i);
  await open(nurse,"/worker/credentials");
  await nurse.locator('a[href^="/declinations/"]:visible').filter({hasText:"Influenza"}).first().click();
  await see(nurse,"Electronic signature");await fits(nurse);
  const path=new URL(nurse.url()).pathname;
  await nurse.locator('input[name="agree"]').check();
  await field(nurse,"Electronic signature").fill("Wrong Name");
  await button(nurse,"Sign and submit").click();await see(nurse,"Enter your name as shown");
  await nurse.locator('input[name="agree"]').check();
  await field(nurse,"Electronic signature").fill(w.firstName+" "+w.lastName);
  await button(nurse,"Sign and submit").click();await see(nurse,"Electronically signed by");await fits(nurse);
  await client.goto(url+path);
  assert.doesNotMatch(await client.locator("body").innerText(),/Electronically signed|I decline/);
  await open(agency,path);await see(agency,"Electronically signed by");
  await open(agency,profile);await health.locator("summary").first().click();
  await flu.locator("summary").click();await button(flu,"Verify completion").click();
  await see(flu,"Verified");
  assert.equal(await db.agencyCheck.count({where:{id:{in:ids},completedOn:{not:null}}}),1);
  agency.once("dialog",d=>d.accept());
  await button(flu,"Request new signature").click();await see(flu,"To sign");
  await open(nurse,path);await see(nurse,"Previous signatures (1)");await see(nurse,"Electronic signature");
  await db.agencyCheck.updateMany({where:{id:{in:ids}},data:{active:false}});
  await db.$disconnect();
});

test("decline and restore, delete application and remove invitation without removing workers",async()=>{
  const {require:load}=createRequire(import.meta.url)("tsx/cjs/api");
  const {prisma:db}=load("../src/lib/prisma.ts",import.meta.url);
  const data={firstName:"Test",lastName:"Cleanup",nurseType:"RN",specialty:"PACU"};
  const a=await db.staffEnrollment.create({data:{...data,email:"cleanup@example.invalid",preference:"Both",tokenHash:randomUUID(),expiresAt:new Date(day(1))}});
  const b=await db.staffEnrollment.create({data:{...data,email:"old@example.invalid",tokenHash:randomUUID(),expiresAt:new Date(day(-5))}});
  await open(agency,"/admin/staff?tab=applications");
  const confirm=async label=>{agency.once("dialog",d=>d.accept());await button(agency,label).click();};
  await confirm("Decline");await see(agency,"Declined (1)");
  assert.equal((await db.staffEnrollment.findUniqueOrThrow({where:{id:a.id}})).tokenHash,null);
  await agency.getByText("Declined (1)").click();await confirm("Restore");await see(agency,"Awaiting review");
  await confirm("Delete application");await see(agency,"Applications & invitations (1)");
  await confirm("Remove invitation");await agency.locator("#applications").waitFor({state:"detached"});
  assert.equal(await db.staffEnrollment.count({where:{id:{in:[a.id,b.id]}}}),0);
  await role(agency,"link","Jamie Example, RN").waitFor();await db.$disconnect();
});

test("assign, save, attest, review and generate a restricted hospital skills report",async()=>{
  const {require:load}=createRequire(import.meta.url)("tsx/cjs/api");
  const {prisma:db}=load("../src/lib/prisma.ts",import.meta.url);
  const {skillMail}=load("../src/lib/skill-mail.ts",import.meta.url);
  const {skills}=load("../src/lib/skills.ts",import.meta.url);
  const worker=await db.user.findFirstOrThrow({where:{email:staffAccess[0]}});
  const path="/admin/staff/"+worker.id;
  await open(agency,path);
  await agency.getByText(/Skills & competencies/).first().click();
  await see(agency,"In progress");
  assert.equal(await db.skillAssessment.count({where:{workerId:worker.id,closedAt:null}}),3);
  await button(agency,"Assign ICU").click();
  await agency.getByRole("link",{name:"In progress"}).nth(3).waitFor();
  const icu=await db.skillAssessment.findFirstOrThrow({where:{workerId:worker.id,specialty:"ICU",closedAt:null}});
  const {latestRevision,sections}=load("../src/lib/skills.ts",import.meta.url);
  const icuRevision=latestRevision("ICU"), icuGroups=sections("ICU",icuRevision), icuQuestions=skills("ICU",icuRevision);
  assert.equal(icu.revision,icuRevision);
  assert.equal(icu.ratings.length,icuQuestions.length);
  await db.skillAssessment.update({where:{id:icu.id},data:{revision:2,ratings:skills("ICU",2).map(()=>-1)}});
  await open(nurse,"/worker/skills");
  await nurse.getByText(/ICU \/ Critical care · CVICU/).first().click();
  await button(nurse,icuQuestions[0]+" · 4").click();
  await button(nurse,"Save & next").click();await see(nurse,"Section 2 of "+icuGroups.length);
  const secondIndex=icuGroups[0].items.length;
  await button(nurse,icuQuestions[secondIndex]+" · 3").click();
  await button(nurse,"Save & next").click();await see(nurse,"Section 3 of "+icuGroups.length);
  const savedICU=await db.skillAssessment.findUniqueOrThrow({where:{id:icu.id}});
  assert.equal(savedICU.revision,icuRevision);
  assert.equal(savedICU.ratings[0],4);
  assert.equal(savedICU.ratings[secondIndex],3);
  assert.equal(savedICU.ratings[secondIndex+1],-1);
  const oldRatings=skills("ICU",2).map((_,i)=>i===0?4:-1);
  await db.skillAssessment.update({where:{id:icu.id},data:{revision:2,ratings:oldRatings}});
  await open(agency,path+"/skills");
  const preserved=await db.skillAssessment.findUniqueOrThrow({where:{id:icu.id}});
  assert.equal(preserved.revision,2);
  assert.deepEqual(preserved.ratings,oldRatings);
  agency.once("dialog",d=>d.accept());
  await button(agency.locator("#ICU"),"Withdraw assignment").click();
  await agency.locator("#ICU").waitFor({state:"detached"});
  const assigned=await db.skillAssessment.findFirstOrThrow({where:{workerId:worker.id,specialty:"RN"}});
  assert.equal(assigned.assignedBy,"activation");
  const sent=[],capture=async(...args)=>{sent.push(args);return "accepted";};
  await skillMail(capture,new Date(),assigned.id);await skillMail(capture,new Date(),assigned.id);
  assert.equal(sent.length,1);assert.equal(sent[0][0],worker.email);
  assert.match(sent[0][3],/worker\/skills/);
  await open(nurse,"/worker/skills");
  await nurse.getByText(/General RN/).first().click();
  const questions=skills("RN");
  for(let i=0;i<8;i++)await button(nurse,questions[i]+" · "+(i%5)).click();
  await button(nurse,"Save & next").click();await see(nurse,"Section 2 of 10");await fits(nurse);
  await open(nurse,"/worker/skills");await nurse.getByText(/General RN/).first().click();
  await see(nurse,"Section 2 of 10");
  for(let i=8;i<80;i++){
    await button(nurse,questions[i]+" · 3").click();
    if(i%8===7&&i<79){await button(nurse,"Save & next").click();await see(nurse,"Section "+(2+Math.floor(i/8))+" of 10");}
  }
  assert.equal(await button(nurse,"Sign & submit").isEnabled(),false);
  await nurse.getByRole("checkbox").check();await button(nurse,"Sign & submit").click();
  await see(nurse,"Awaiting review");
  await open(agency,path+"/skills");await see(agency,"Review ratings 0–2 (6)");
  await button(agency,"Approve self-assessment").click();await see(agency,"Generate report");
  await agency.locator('select[name="facility"]').selectOption({label:"Example Recovery Center"});
  await button(agency,"Generate report").click();await see(agency,"Competency report");
  assert.doesNotMatch(await agency.locator("main").innerText(),/TB screening|FICTIONAL-01|test.HEIC/);
  await open(agency,path+"/skills");await see(agency,"Approved");
  const reviewed=await db.skillAssessment.findUniqueOrThrow({where:{id:assigned.id}});
  assert.ok(reviewed.approvedAt&&reviewed.expires);
  const later=new Date(+reviewed.expires-6*86400000);
  await skillMail(capture,later,assigned.id);await skillMail(capture,later,assigned.id);
  assert.equal(sent.length,3);assert.equal(sent[2][0],"anthony@statworkforce.com");
  agency.once("dialog",d=>d.accept());await button(agency,"Request reassessment").click();await see(agency,"History");
  assert.equal(await db.skillAssessment.count({where:{workerId:worker.id,closedAt:null}}),3);
  await db.$disconnect();
});

test("master catalog PACU upgrades untouched assignments and saves rated and supplemental responses",async()=>{
  const {require:load}=createRequire(import.meta.url)("tsx/cjs/api");
  const {prisma:db}=load("../src/lib/prisma.ts",import.meta.url);
  const {skills,sections,detailFields,latestRevision}=load("../src/lib/skills.ts",import.meta.url);
  const worker=await db.user.findFirstOrThrow({where:{email:staffAccess[0]}});
  const record=await db.skillAssessment.findFirstOrThrow({where:{workerId:worker.id,specialty:"PACU",closedAt:null}});
  const revision=latestRevision("PACU"), groups=sections("PACU",revision), fields=detailFields("PACU",revision);
  assert.equal(record.revision,revision);
  assert.equal(record.ratings.length,skills("PACU",revision).length);
  assert.ok(record.ratings.every(r=>r===-1));
  await db.skillAssessment.update({where:{id:record.id},data:{revision:2,ratings:skills("PACU",2).map(()=>-1)}});
  await open(nurse,"/worker/skills");
  await nurse.getByText(/PACU · Phase I & II/).first().click();
  await see(nurse,"Section 1 of "+groups.length);
  const first=skills("PACU",revision)[0];
  const group=nurse.getByRole("group",{name:first,exact:true});
  assert.equal(await group.getByRole("button").count(),5);
  await button(group,first+" · 1").click();
  await nurse.getByText("Practice settings · optional",{exact:true}).click();
  await field(nurse,"ICU").fill("5.5");
  await nurse.getByText("Credentials and certifications · optional",{exact:true}).click();
  await field(nurse,"BLS").selectOption("yes");
  await button(nurse,"Save & next").click();
  await see(nurse,"Section 2 of "+groups.length);
  const saved=await db.skillAssessment.findUniqueOrThrow({where:{id:record.id}});
  assert.equal(saved.revision,revision);
  assert.equal(saved.ratings.length,skills("PACU",revision).length);
  assert.equal(saved.ratings[0],1);
  assert.equal(saved.ratings[groups[0].items.length],-1);
  assert.equal(saved.pacuDetails[fields.find(f=>f.group==="Practice settings"&&f.label==="ICU").key],"5.5");
  assert.equal(saved.pacuDetails[fields.find(f=>f.group==="Credentials and certifications"&&f.label==="BLS").key],"yes");
  await fits(nurse);
  await db.$disconnect();
});

test("private intake, one response, no automatic access and reviewed CRM import",async()=>{
  const {Client}=createRequire(import.meta.url)("pg");
  const db=new Client({connectionString:process.env.DATABASE_URL});
  await db.connect();
  const p=await page(375);
  try{
    await open(agency,"/admin/inquiries?type=HOSPITAL");
    const send=button(agency,"Send intake form").first();
    agency.once("dialog",d=>d.accept());await send.click();
    await see(agency,"Email is unavailable.");
    const lead=(await db.query('SELECT id,email FROM "StaffingInquiry" WHERE type=$1 LIMIT 1',["HOSPITAL"])).rows[0];
    const key=randomBytes(32).toString("base64url");
    const id=randomUUID();
    await db.query(`INSERT INTO "HospitalIntake" (id,source,recipient,digest,"expiresAt","sentAt","sentBy")
      VALUES ($1,$2,$3,$4,now()+interval '7 days',now(),'test')`,[id,"lead:"+lead.id,lead.email,createHash("sha256").update(key).digest("hex")]);
    await open(p,"/hospital-intake#"+key);
    await field(p,"Facility name").fill("Fictional Coast Center");
    await field(p,"City").fill("Valencia");
    await field(p,"State (two letters)").fill("ca");
    await field(p,"Full name").fill("Test Coordinator");
    await field(p,"Work email").fill("profile@example.invalid");
    await p.locator('[name=needs]').fill("PACU registry");
    await fits(p);
    await button(p,"Submit hospital profile").click();
    await see(p,"received your profile");
    await p.reload();await see(p,"already used");
    assert.equal((await db.query('SELECT id FROM "AgencyHospital" WHERE "facilityName"=$1',["Fictional Coast Center"])).rowCount,0);
    await open(agency,"/admin/inquiries?type=HOSPITAL");
    await role(agency,"link","Review completed intake →").click();
    await see(agency,"Review hospital profile");
    const review=agency.locator("section").filter({hasText:"Review hospital profile"});
    assert.equal(await field(review,"Facility name").inputValue(),"Fictional Coast Center");
    assert.equal(await review.locator("textarea[name=internalNotes]").inputValue(),"Staffing needs · PACU registry");
    await button(review,"Approve & save profile").click();
    await see(agency,"Hospital record added.");
    const created=await db.query('SELECT "portalHospitalId",status FROM "AgencyHospital" WHERE "facilityName"=$1',["Fictional Coast Center"]);
    assert.deepEqual(created.rows,[{portalHospitalId:null,status:"PROSPECT"}]);
    await open(agency,"/admin/inquiries?type=HOSPITAL");
    await see(agency,"Profile saved");
  }finally{await db.end();await p.close();}
});

test("owner email recovery, private response, expiry, password change and replay rejection",async()=>{
  const p=await page(375);
  await open(p,"/owner/login");
  await role(p,"link","Forgot your password?").click();
  await p.waitForURL("**/owner/setup");
  await field(p,"Agency email").fill("someone@example.invalid");
  await button(p,"Email me a reset link").click();
  await see(p,"If the email matches");
  const notice=await p.getByRole("status").innerText();
  await open(p,"/owner/setup");
  await field(p,"Agency email").fill(email.toUpperCase());
  await button(p,"Email me a reset link").click();
  await see(p,"If the email matches");
  assert.equal(await p.getByRole("status").innerText(),notice);
  await fits(p);
  const openResetLink=async grant=>{
    await open(p,"/owner/login");
    await open(p,"/owner/reset#"+grant);
    await button(p,"Continue to reset password").click();
  };
  for(const bad of [emailGrant(email,Date.now()-31*60000),emailGrant("other@example.invalid",Date.now())]){
    await openResetLink(bad);
    await see(p,"This link or code is invalid");
  }
  const grant=emailGrant(email,Date.now());
  await openResetLink(grant);
  const next=randomUUID();
  await field(p,"New password").fill(next);
  await field(p,"Confirm new password").fill(next);
  await button(p,"Save password and open CRM").click();
  await p.waitForURL("**/admin");
  await button(p,"Sign out").click();
  await p.waitForURL("**/owner/login");
  await openResetLink(grant);
  await see(p,"This link or code is invalid");
  await open(p,"/owner/login");
  await field(p,"Agency email").fill(email);
  await field(p,"Password").fill(next);
  await button(p,"Sign in").click();
  await p.waitForURL("**/admin");
  currentOwnerPassword=next;
  await agency.close();
  agency=p;
});

test("employee mobile API: private requests, profile, competencies and simulated push",async()=>{
  const {require:load}=createRequire(import.meta.url)("tsx/cjs/api");
  const {prisma:db}=load("../src/lib/prisma.ts",import.meta.url);
  const {queueEmployeeOpening,processEmployeePushes}=load("../src/lib/employee-push.ts",import.meta.url);
  const staff=await db.user.findFirstOrThrow({where:{email:staffAccess[0]}});
  const api=url+"/api/employee";
  const login=await fetch(api+"/token",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email:staffAccess[0],password:staffAccess[1]})});
  assert.equal(login.status,200);
  const {token}=await login.json();
  const headers={Authorization:"Bearer "+token,"Content-Type":"application/json"};
  const get=async()=>{const res=await fetch(api,{headers});assert.equal(res.status,200);return res.json();};
  const post=async(body)=>fetch(api,{method:"POST",headers,body:JSON.stringify(body)});
  assert.equal((await fetch(api)).status,401);
  const original=await get();
  assert.ok(Array.isArray(original.tasks));
  assert.match(original.today,/^\d{4}-\d{2}-\d{2}$/);
  const summary=await fetch(api+"/portal?summary=1",{headers});
  assert.equal(summary.status,200);
  const portal=await summary.json();
  assert.ok(portal.documents.every(d=>d.workerId===staff.id&&!Object.hasOwn(d,"data")));
  assert.ok(portal.requests.every(r=>!r.next.length&&!Object.hasOwn(r,"receipt")));
  assert.equal((await fetch(api+"/portal?summary=1")).status,401);
  const sendWorkspace=body=>fetch(api+"/workspace",{method:"POST",headers,body:JSON.stringify(body)});
  for(const body of [{action:"onboarding",worker:staff.id},{action:"reviewLate",id:"missing",approve:true},
    {action:"deadlines",worker:staff.id,items:[{id:"test",due:""}],due:null}]){
    assert.equal((await sendWorkspace(body)).status,401);
  }
  assert.equal((await sendWorkspace({action:"late",worker:staff.id,requestId:"invalid",reason:"test"})).status,400);
  assert.equal((await sendWorkspace({action:"late",requestId:"invalid",reason:"test",clockIn:"invalid"})).status,409);
  // Exercise the versioned mobile wire contract against a disposable draft.
  const {skills}=load("../src/lib/skills.ts",import.meta.url);
  const mobileDraft=await db.skillAssessment.create({data:{workerId:staff.id,assignedBy:staff.id,specialty:"PACU",revision:2,ratings:skills("PACU",2).map((_,i)=>i===0?2:-1)}});
  try{
    const a=(await get()).skills.items.find(x=>x.id===mobileDraft.id);
    assert.equal(a.revision,1); // installed app compatibility
    assert.equal(a.questionnaire.revision,2);
    assert.deepEqual(a.questionnaire.options.map(o=>o.value),[1,2,3,4]);
    const canonical={action:"skills",id:a.id,version:a.version,ratings:a.questionnaire.ratings.map(()=>1),attest:false,ratingProtocol:"canonical",questionnaireRevision:2,pacuDetails:{icuYears:"5.5",bls:"yes"}};
    assert.equal((await post({...canonical,questionnaireRevision:3})).status,409);
    assert.equal((await post({...canonical,pacuDetails:{icuYears:"90"}})).status,409);
    assert.equal((await post({...canonical,ratings:canonical.ratings.map(()=>0)})).status,409);
    assert.equal((await post(canonical)).status,200);
    const updated=(await get()).skills.items.find(x=>x.id===a.id);
    assert.deepEqual(updated.questionnaire.ratings,canonical.ratings);
    assert.deepEqual(updated.questionnaire.supplementalResponses,canonical.pacuDetails);
    assert.ok(updated.ratings.every(v=>v===0));
    assert.equal((await post(canonical)).status,409); // stale version
    assert.equal((await post({action:"skills",id:a.id,version:updated.version,ratings:updated.ratings,attest:false})).status,200);
    const compatible=(await get()).skills.items.find(x=>x.id===a.id);
    assert.deepEqual(compatible.questionnaire.supplementalResponses,canonical.pacuDetails);
    assert.deepEqual(compatible.questionnaire.ratings,canonical.ratings);
  }finally{await db.skillAssessment.delete({where:{id:mobileDraft.id}});}
  const prefix="Credential fixture "+randomUUID();
  const upload=async(op,name,number,content,record)=>{
    const form=new FormData();
    for(const [key,value] of Object.entries({op,type:"OTHER",customName:name,issuingBody:"Fixture",credentialNumber:number,
      expirationDate:number==="1"?"2030-05-18":"2031-06-24",id:record?.id??"",version:record?.updatedAt??""}))form.set(key,value);
    if(content)form.set("file",new Blob(["%PDF-1.4\\n"+prefix+content+"\n%%EOF"],{type:"application/pdf"}),number+".pdf");
    const res=await fetch(api,{method:"POST",headers:{Authorization:headers.Authorization},body:form});
    return res.status;
  };
  const find=async name=>(await get()).credentials.find(c=>c.customName===name);
  try{
    const result=await Promise.all([upload("create",prefix,"1","a"),upload("create",prefix,"2","b")]);
    assert.deepEqual(result.sort(),[200,400]);
    const first=await find(prefix);
    const preview=await fetch(url+"/api/credentials/"+first.id+"/file",{headers});
    assert.equal(preview.status,200);assert.match(await preview.text(),/%PDF-/);
    assert.equal((await fetch(url+"/api/credentials/"+first.id+"/file")).status,401);
    const raw=new FormData();
    raw.set("file",new Blob(["not a PDF"],{type:"image/png"}),"photo.png");
    assert.equal((await fetch(api,{method:"POST",headers:{Authorization:headers.Authorization},body:raw})).status,400);
    assert.equal(await upload("create",prefix.toLowerCase(),"3","c"),400);
    assert.equal(await upload("edit",prefix,"4","renewed",first),200);
    const renewed=await find(prefix);
    assert.equal(renewed.id,first.id);
    assert.equal(renewed.expirationDate.slice(0,10),"2031-06-24");
    assert.equal(await upload("create",prefix+" second","5","renewed"),400);
    assert.equal(await upload("create",prefix+" second","6","other"),200);
    const other=await find(prefix+" second");
    assert.equal(await upload("edit",prefix,"7","bad",other),400);
    assert.equal(await upload("delete",prefix,"4",null,renewed),200);
    const deleted=await db.credential.findUniqueOrThrow({where:{id:first.id}});
    assert.equal(await upload("create",prefix,"8","new"),200);
    assert.equal(await upload("restore",prefix,"4",null,{id:first.id,updatedAt:deleted.updatedAt.toISOString()}),400);
  }finally{
    await db.credential.deleteMany({where:{userId:staff.id,customName:{startsWith:prefix,mode:"insensitive"}}});
  }
  assert.equal(original.profile.email,staffAccess[0]);assert.ok(original.skills.items.length);
  assert.equal((await post({action:"profile",firstName:"Forbidden",lastName:"Change",phone:"555-0100",pushRegistry:true,pushTravel:false})).status,200);
  const locked=(await get()).profile;
  assert.equal(locked.firstName,staff.firstName);assert.equal(locked.lastName,staff.lastName);assert.equal(locked.phone,"555-0100");
  const facility=await db.agencyHospital.create({data:{facilityName:"Employee mobile integration fixture "+randomUUID(),status:"APPROVED",isDemo:false}});
  const base={clientId:facility.id,unit:"Mobile fixture",specialty:staff.specialties[0],nurseType:staff.nurseType,quantity:1,startsAt:new Date(Date.now()+90*86400000),endsAt:new Date(Date.now()+90*86400000+36000000)};
  const privateJob=await db.agencyRequest.create({data:base});
  const publicJob=await db.agencyRequest.create({data:{...base,unit:"Mobile listing",agencyListing:true}});
  try{
    await queueEmployeeOpening(db,privateJob);
    await queueEmployeeOpening(db,publicJob);
    await queueEmployeeOpening(db,publicJob);
    assert.equal(await db.employeePush.count({where:{requestId:privateJob.id}}),0);
    assert.equal(await db.employeePush.count({where:{requestId:publicJob.id,workerId:staff.id}}),1);
    let state=await get();
    assert.ok(state.jobs.some(j=>j.id===publicJob.id));assert.ok(!state.jobs.some(j=>j.id===privateJob.id));
    assert.equal((await post({action:"interest",id:privateJob.id,withdraw:false})).status,200);
    assert.equal(await db.agencyResponse.count({where:{requestId:privateJob.id}}),0);
    await db.user.update({where:{id:staff.id},data:{expoPushToken:"ExponentPushToken[synthetic_test]"}});
    const calls=[];
    await processEmployeePushes(async(_url,init)=>{calls.push(JSON.parse(init.body));return Response.json({data:{status:"ok",id:"simulated"}});});
    await processEmployeePushes(async()=>{throw Error("should not resend");});
    assert.equal(calls.filter(c=>c.to==="ExponentPushToken[synthetic_test]"&&c.data.requestId===publicJob.id).length,1);
    assert.doesNotMatch(JSON.stringify(calls),/Mobile listing|Mobile fixture|555-0100/);
    const match=await db.agencyResponse.create({data:{requestId:privateJob.id,workerId:staff.id,matchedAt:new Date()}});
    state=await get();assert.ok(state.jobs.some(j=>j.id===privateJob.id));
    const stale=await post({action:"offer",id:privateJob.id,offer:new Date(0).toISOString(),decision:"accept"});
    assert.match((await stale.json()).message,/no longer/);
    const restoreMobile=await prepareClearance(privateJob.id);
    await db.agencyResponse.create({data:{requestId:publicJob.id,workerId:staff.id,matchedAt:new Date(),acceptedAt:new Date()}});
    const blocked=await post({action:"offer",id:privateJob.id,offer:match.matchedAt.toISOString(),decision:"accept"});
    assert.match((await blocked.json()).message,/Schedule conflict/);
    assert.equal(await db.agencyResponse.count({where:{requestId:privateJob.id,acceptedAt:{not:null}}}),0);
    await db.agencyResponse.deleteMany({where:{requestId:publicJob.id,workerId:staff.id}});

    assert.equal((await post({action:"offer",id:privateJob.id,offer:match.matchedAt.toISOString(),decision:"accept"})).status,200);
    await restoreMobile();
    assert.ok((await db.agencyResponse.findUniqueOrThrow({where:{requestId_workerId:{requestId:privateJob.id,workerId:staff.id}}})).acceptedAt);
    await db.agencyRequest.update({where:{id:privateJob.id},data:{weeks:4,weeklyHours:36}});
    const ownerLogin=await fetch(api+"/token",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({email,password:currentOwnerPassword})});
    const auth={authorization:"Bearer "+(await ownerLogin.json()).token,"content-type":"application/json"};
    const board=async()=>await (await fetch(api+"/admin",{headers:auth})).json();
    const contract=(await board()).contracts.find(c=>c.id===privateJob.id);
    assert.equal(contract.worker,staff.id);
    const schedule=()=>fetch(api+"/admin",{method:"POST",headers:auth,body:JSON.stringify({action:"schedule",id:privateJob.id,worker:staff.id,
      date:new Date(+base.startsAt+7*86400000).toISOString().slice(0,10),start:"19:00",end:"07:00",count:2})});
    assert.equal((await schedule()).status,200);
    assert.equal((await schedule()).status,409);
    const dates=(await board()).contracts.find(c=>c.id===privateJob.id).dates;
    assert.equal(dates.length,2);
    const upcoming=await get();
    assert.ok(dates.every(d=>upcoming.jobs.some(j=>j.id===d.id&&j.response.matchedAt)));
    const {expireOffers}=createRequire(import.meta.url)("tsx/cjs/api").require("../src/lib/data/expire-offers.ts",import.meta.url);
    const extra=upcoming.jobs.find(j=>j.id===dates[1].id);
    assert.equal(extra.contractId,privateJob.id);
    const declineDate=await post({action:"offer",id:extra.id,offer:extra.response.matchedAt,decision:"decline"});
    assert.match((await declineDate.json()).message,/other travel shifts are unchanged/);
    const declinedBoard=await board();
    assert.ok(declinedBoard.alerts.some(a=>a.title==="Travel shift declined"&&a.payload.requestId===extra.id));
    const afterDecline=declinedBoard.contracts.find(c=>c.id===privateJob.id);
    assert.equal(afterDecline.dates.find(d=>d.id===extra.id).status,"Declined");
    assert.equal(afterDecline.dates.find(d=>d.id===dates[0].id).status,"Pending");
    const later=new Date(+base.startsAt+30*86400000);
    await expireOffers(later,db,dates[0].id);
    await expireOffers(later,db,privateJob.id);
    assert.equal(await db.agencyResponse.count({where:{requestId:dates[0].id,matchedAt:{not:null}}}),0);
    assert.equal(await db.agencyResponse.count({where:{requestId:privateJob.id,acceptedAt:{not:null},matchedAt:{not:null}}}),1);
    const assessment=state.skills.items.find(a=>!a.submittedAt&&!a.closedAt);
    if(assessment){
      assert.equal((await post({action:"skills",id:assessment.id,version:assessment.version,ratings:assessment.ratings.map(()=>-1),attest:true})).status,409);
      const result=await post({action:"skills",id:assessment.id,version:assessment.version,ratings:assessment.ratings.map(()=>3),attest:false});
      assert.equal(result.status,200);
      assert.equal((await post({action:"skills",id:assessment.id,version:assessment.version,ratings:assessment.ratings,attest:false})).status,409);
    }
  }finally{
    await db.agencyRequest.deleteMany({where:{contractId:privateJob.id}});
    await db.agencyRequest.deleteMany({where:{id:{in:[privateJob.id,publicJob.id]}}});
    await db.agencyHospital.delete({where:{id:facility.id}});
    await db.user.update({where:{id:staff.id},data:{phone:staff.phone,pushRegistry:staff.pushRegistry,pushTravel:staff.pushTravel,expoPushToken:null}});
    await db.$disconnect();
  }
});

const loginStaffForCoverage=p=>login(p,"Staff",...staffAccess);

test("accepted shift clock is scoped, sequential, server-timed and append only",async()=>{
  const {require:load}=createRequire(import.meta.url)("tsx/cjs/api");
  const {prisma:db}=load("../src/lib/prisma.ts",import.meta.url);
  const api=url+"/api/employee";
  const login=await fetch(api+"/token",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email:staffAccess[0],password:staffAccess[1]})});
  const {user,token}=await login.json();
  const headers={Authorization:"Bearer "+token,"Content-Type":"application/json"};
  const facility=await db.agencyHospital.create({data:{facilityName:"Timecard fixture",status:"APPROVED"}});
  const job=await db.agencyRequest.create({data:{clientId:facility.id,unit:"Clock fixture",specialty:"PACU",nurseType:"RN",quantity:1,startsAt:new Date(Date.now()-3600000),endsAt:new Date(Date.now()+3600000)}});
  const key={requestId:job.id,workerId:user.id};
  const punch=async(kind,sequence,other={})=>(await fetch(api+"/clock",{headers,method:"POST",body:JSON.stringify({requestId:job.id,kind,sequence,...other})})).status;
  assert.equal(await punch("IN",1),409);
  await db.agencyResponse.create({data:{...key,matchedAt:new Date()}});
  assert.equal(await punch("IN",1),409);
  await db.agencyResponse.update({where:{requestId_workerId:key},data:{acceptedAt:new Date()}});
  assert.equal(await punch("IN",1,{recordedAt:"2000-01-01"}),409);
  assert.deepEqual((await Promise.all([punch("IN",1),punch("IN",1)])).sort(),[200,409]);
  assert.equal(await punch("MEAL_END",2),409);
  assert.equal(await punch("MEAL_START",2),200);
  assert.equal(await punch("OUT",3),409);
  assert.equal(await punch("MEAL_END",3),200);
  const next=await db.agencyRequest.create({data:{clientId:facility.id,unit:"Later coverage",agencyListing:true,
    specialty:"PACU",nurseType:"RN",quantity:1,startsAt:new Date(Date.now()+1800000),endsAt:new Date(Date.now()+7200000)}});
  const volunteer=async()=>await (await fetch(api,{headers,method:"POST",body:JSON.stringify({action:"interest",id:next.id,withdraw:false})})).json();
  assert.match((await volunteer()).message,/Schedule conflict.*Clock fixture/);
  assert.equal(await punch("OUT",4),200);
  assert.match((await volunteer()).message,/You volunteered/);
  await open(agency,"/admin");
  await see(agency,"Started shifts");
  await see(agency,"Jamie Example · Clocked out");
  await db.agencyRequest.delete({where:{id:next.id}});
  const hospital=await db.agencyHospital.findFirstOrThrow({where:{portalHospitalId:{not:null},isDemo:false,archivedAt:null,status:{not:"INACTIVE"}}});
  const late=await db.agencyRequest.create({data:{clientId:hospital.id,unit:"Remaining coverage",specialty:"PACU",nurseType:"RN",quantity:1,
    startsAt:new Date(Date.now()-300000),endsAt:new Date(Date.now()+3600000)}});
  try{
    const staffPage=await page(375);
    await loginStaffForCoverage(staffPage);
    await open(staffPage,"/worker?job="+late.id);
    await see(staffPage,"Remaining hours only");
    await button(staffPage.locator("article").filter({hasText:"Remaining coverage"}),"Volunteer for this shift").click();
    await see(staffPage,"You volunteered");
    const ownerLogin=await fetch(api+"/token",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({email,password:currentOwnerPassword})});
    assert.equal(ownerLogin.status,200);
    const adminBoard=await (await fetch(api+"/admin",{headers:{authorization:"Bearer "+(await ownerLogin.json()).token}})).json();
    const current=adminBoard.requests.find(r=>r.id===late.id);
    assert.ok(current?.started && current.volunteers.length===1);
    assert.ok(adminBoard.alerts.some(a=>a.payload?.requestId===current.id));
    await open(agency,"/admin?tab=open");
    const notice=agency.getByRole("link",{name:/Remaining hours.*Review request/});
    await notice.waitFor();
    assert.ok((await notice.getAttribute("href")).includes("edit="+late.id));
    await notice.click();
    await agency.waitForURL("**/admin?edit="+late.id+"#request-"+late.id);
    const restoreLate=await prepareClearance(late.id);
    await button(agency.locator("article").filter({hasText:"Remaining coverage"}),"Confirm remaining hours").click();
    await see(agency,"Volunteer confirmed.");await restoreLate();
    await open(staffPage,"/worker");
    await button(staffPage.locator("article").filter({hasText:"Remaining coverage"}),"Clock in").waitFor();
    await staffPage.close();
  }finally{await db.agencyRequest.delete({where:{id:late.id}});}
  assert.equal(await punch("IN",5),409);
  const events=await db.agencyPunch.findMany({where:key,orderBy:{sequence:"asc"}});
  assert.equal(events.length,4);assert.ok(events.every(e=>Math.abs(Date.now()-e.recordedAt)<120000));
  await assert.rejects(db.agencyPunch.update({where:{id:events[0].id},data:{kind:"OUT"}}));
  await assert.rejects(db.agencyPunch.delete({where:{id:events[0].id}}));
  const data=await (await fetch(api,{headers})).json();
  assert.equal(data.cards.find(c=>c.requestId===job.id).state,"Completed");
  await db.$disconnect();
});

test("confirmed volunteers can clock in on the website and finish after shift end",async()=>{
  const {require:load}=createRequire(import.meta.url)("tsx/cjs/api");
  const {prisma:db}=load("../src/lib/prisma.ts",import.meta.url);
  const worker=await db.user.findFirstOrThrow({where:{email:staffAccess[0]}});
  const facility=await db.agencyHospital.create({data:{facilityName:"Portal clock fixture",status:"APPROVED"}});
  const now=new Date();
  const job=await db.agencyRequest.create({data:{clientId:facility.id,unit:"Web clock",specialty:"PACU",nurseType:"RN",quantity:1,
    startsAt:new Date(Date.now()+600000),endsAt:new Date(Date.now()+3600000),
    responses:{create:{workerId:worker.id,interestedAt:now,matchedAt:now,acceptedAt:now}}}});
  const p=await page(375);
  await login(p,"Staff",...staffAccess);
  await open(p,"/worker?job="+job.id);
  await see(p,"Confirmed · Clock in at shift start");
  const card=p.locator("article").filter({hasText:"Portal clock fixture"});
  assert.equal(await button(card,"Clock in").count(),0);
  await db.agencyRequest.update({where:{id:job.id},data:{startsAt:new Date(Date.now()-3600000)}});
  await open(p,"/worker");
  await button(card,"Clock in").click();
  await see(card,"Clocked in");
  await button(card,"Start lunch").click();
  await button(card,"End lunch").click();
  await button(card,"Clock out").waitFor();
  await db.agencyRequest.update({where:{id:job.id},data:{endsAt:new Date(Date.now()-1000)}});
  await open(p,"/worker");
  await button(card,"Clock out").click();
  await see(p,"Last clock out · Portal clock fixture");
  await fits(p);
  await p.close();
  await db.$disconnect();
});

test("staff profile saves specialties and leaves identity and approvals unchanged",async()=>{
  const p=await page(375);
  await login(p,"Staff",...staffAccess);
  await role(p,"link","Profile").click();
  await see(p,"My profile");
  await see(p,staffAccess[0]);
  const selected=p.locator('input[name=specialty]:checked');
  const initial=await selected.evaluateAll(nodes=>nodes.map(n=>n.value));
  for(const label of initial)await field(p,label).uncheck();
  await button(p,"Save specialties").click();
  await see(p,"Select at least one valid specialty.");
  for(const label of initial)await field(p,label).check();
  await field(p,"Endoscopy / GI").check();
  await button(p,"Save specialties").click();
  await see(p,"Specialties saved.");
  await open(p,"/worker/profile");
  assert.ok(await field(p,"Endoscopy / GI").isChecked());
  await fits(p);
  const {require:load}=createRequire(import.meta.url)("tsx/cjs/api");
  const {prisma:db}=load("../src/lib/prisma.ts",import.meta.url);
  const w=await db.user.findUniqueOrThrow({where:{email:staffAccess[0]},include:{assessments:{where:{specialty:"GI",closedAt:null}}}});
  assert.equal(w.accountType,"WORKER");
  assert.equal(w.firstName,"Jamie");
  assert.equal(w.assessments.length,1);
  assert.equal(w.assessments[0].approvedAt,null);
  await p.close();
  await db.$disconnect();
});

test("staff weekly form and reviewed late punches preserve original records",async()=>{
  const {require:load}=createRequire(import.meta.url)("tsx/cjs/api");
  const {prisma:db}=load("../src/lib/prisma.ts",import.meta.url);
  const worker=await db.user.findUniqueOrThrow({where:{email:staffAccess[0]}});
  const facility=await db.agencyHospital.create({data:{facilityName:"Weekly form fixture",status:"APPROVED"}});
  const date=day(-14);
  const job=await db.agencyRequest.create({data:{clientId:facility.id,unit:"Late coverage",specialty:"PACU",nurseType:"RN",quantity:1,
    startsAt:new Date(date+"T14:00:00Z"),endsAt:new Date(date+"T23:00:00Z"),
    responses:{create:{workerId:worker.id,matchedAt:new Date(),acceptedAt:new Date()}}}});
  const p=await page(375);
  await login(p,"Staff",...staffAccess);
  await role(p,"link","Timecards").click();
  await see(p,"My timecards");
  await p.getByRole("link",{name:/Weekly form fixture/}).click();
  await see(p,"Weekly timesheet");
  await button(p,"Print / Save PDF").waitFor();
  await p.locator("summary").first().click();
  await field(p,"Clock in").fill(date+"T07:00");
  await field(p,"Lunch out").fill(date+"T11:00");
  await field(p,"Lunch in").fill(date+"T11:30");
  await field(p,"Clock out").fill(date+"T15:30");
  await field(p,"Reason for correction").fill("   ");
  await button(p,"Submit for review").click();
  await see(p,"Explain the missed punch");
  await field(p,"Reason for correction").fill("Time clock was offline");
  await button(p,"Submit for review").click();
  await see(p,"Pending review");
  await see(p,"Total hours · 00:00:00");
  await fits(p);
  await open(agency,"/admin/timecards");
  await agency.locator("summary").filter({hasText:"Weekly form fixture"}).first().click();
  await see(agency,"Time clock was offline");
  await button(agency,"Approve late punches").click();
  await agency.getByText(/Late punches awaiting review/).waitFor({state:"hidden"});
  await open(p,"/worker/timecards?shift="+job.id);
  await see(p,"Total hours · 08:00:00");
  assert.equal(await db.agencyPunch.count({where:{requestId:job.id}}),0);
  assert.equal(await db.latePunch.count({where:{requestId:job.id,approved:true}}),1);
  await p.locator("summary").first().click();
  await field(p,"Clock in").fill(date+"T06:45");
  await field(p,"Clock out").fill(date+"T16:15");
  await field(p,"Reason for correction").fill("Correct both recorded times");
  await button(p,"Submit for review").click();
  await see(p,"Pending review");
  await see(p,"Total hours · 08:00:00");
  await open(agency,"/admin/timecards");
  await agency.locator("summary").filter({hasText:"Weekly form fixture"}).first().click();
  await see(agency,"Correct both recorded times");
  await button(agency,"Approve late punches").click();
  await agency.getByText(/Late punches awaiting review/).waitFor({state:"hidden"});
  await open(p,"/worker/timecards?shift="+job.id);
  await see(p,"Total hours · 09:00:00");
  await see(p,"11:30");
  assert.equal(await db.latePunch.count({where:{requestId:job.id,approved:true}}),2);
  await p.emulateMedia({media:"print"});
  await see(p,"Manager signature");
  await see(p,"Employee certification");
  await p.close();await db.$disconnect();
});

test("employee portal requests, private publication and authorization",async()=>{
  const {require:load}=createRequire(import.meta.url)("tsx/cjs/api");
  const {prisma:db}=load("../src/lib/prisma.ts",import.meta.url);
  const p=await page(375),anonymous=await page(375);
  const worker=await db.user.findUniqueOrThrow({where:{email:staffAccess[0]}});
  const api=url+"/api/employee/portal",headers={"x-employee-portal":"1"};
  // The browser sends its Secure session on trusted loopback. The standalone
  // HTTP test client may omit that cookie over the local CI server's HTTP URL.
  const post=(page,values)=>page.evaluate(async({api,headers,values})=>{
    const body=new FormData();
    for(const [key,value] of Object.entries(values)){
      if(key==="file")body.append(key,new File([value],"fixture.pdf",{type:"application/pdf"}));
      else body.append(key,value);
    }
    return (await fetch(api,{method:"POST",headers,body})).status;
  },{api,headers,values});
  const readDocument=id=>p.evaluate(async path=>{
    const response=await fetch(path);
    return {status:response.status,bytes:Array.from(new Uint8Array(await response.arrayBuffer()))};
  },api+"?document="+id);
  const subject="Portal test "+randomUUID();
  try{
    await login(p,"Staff",...staffAccess);
    for(const section of ["jobs","assignments","tasks","resources","pay","reimbursements","contacts","preferences","help","catalog","referrals"]){
      await open(p,"/worker/portal/"+section);await fits(p);
    }
    const body={action:"request",kind:"SUPPORT",category:"Technical support",subject,details:"Disposable test request",submissionKey:randomUUID()};
    assert.equal(await post(p,body),200);
    assert.equal(await post(p,body),200);
    const rows=await db.employeePortalRequest.findMany({where:{workerId:worker.id,subject}});
    assert.equal(rows.length,1);
    const row=rows[0];
    assert.equal(await post(p,{action:"review",id:row.id,status:"RESOLVED",version:row.updatedAt.toISOString()}),403);
    assert.equal((await anonymous.request.get(api+"?receipt="+row.id)).status(),401);
    await open(agency,"/admin/employee-portal");
    await see(agency,subject);
    assert.equal(await post(agency,{action:"review",id:row.id,status:"RESOLVED",note:"Fixture resolved",version:row.updatedAt.toISOString()}),200);
    await open(p,"/worker/portal/help");await see(p,"Resolved");
    const title="Portal fixture document "+randomUUID();
    const data=Buffer.from("%PDF-1.4\n%%EOF\n");
    assert.equal(await post(agency,{action:"publish",workerId:worker.id,kind:"PAY_STATEMENT",title,date:day(0),file:data.toString()}),200);
    const doc=await db.employeePortalDocument.findFirstOrThrow({where:{workerId:worker.id,title}});
    assert.equal(Buffer.from(doc.data).subarray(0,8).toString(),"SWF-V001");
    assert.ok(!Buffer.from(doc.data).includes(data));
    await open(p,"/worker/portal/pay");await see(p,title);
    const result=await readDocument(doc.id);assert.equal(result.status,200);assert.deepEqual(Buffer.from(result.bytes),data);
    assert.equal((await anonymous.request.get(api+"?document="+doc.id)).status(),401);
    assert.equal(await post(agency,{action:"archive",id:doc.id}),200);
    assert.equal((await readDocument(doc.id)).status,404);
  }finally{await p.close();await anonymous.close();await db.$disconnect();}
});

test("ten mobile staff and owner cycles on disposable timecards and portal records",async t=>{
  const {require:load}=createRequire(import.meta.url)("tsx/cjs/api");
  const {prisma:db}=load("../src/lib/prisma.ts",import.meta.url);
  const api=url+"/api/employee";
  const loginAs=async(email,password)=>{
    const res=await fetch(api+"/token",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({email,password})});
    assert.equal(res.status,200);
    return {authorization:"Bearer "+(await res.json()).token};
  };
  const staff=await loginAs(...staffAccess),owner=await loginAs(email,currentOwnerPassword);
  const get=async(path,headers)=>{
    const response=await fetch(api+path,{headers});
    assert.equal(response.status,200);
    return response.json();
  };
  const workspace=async(headers,body)=>(await fetch(api+"/workspace",{headers:{...headers,"content-type":"application/json"},method:"POST",body:JSON.stringify(body)})).status;
  const portal=async(headers,values)=>{
    const body=new FormData();
    for(const [key,value] of Object.entries(values))body.set(key,value);
    return (await fetch(api+"/portal",{method:"POST",headers:{...headers,"x-employee-portal":"1"},body})).status;
  };
  const workerId=(await get("",staff)).profile.id;
  const facility=await db.agencyHospital.create({data:{facilityName:"Correction fixture",status:"APPROVED"}});
  try{
    for(let i=1;i<=10;i++)await t.test("round "+i,async()=>{
      const date=day(-90-i);
      const job=await db.agencyRequest.create({data:{clientId:facility.id,unit:"Fixture "+i,specialty:"PACU",nurseType:"RN",quantity:1,
        startsAt:new Date(date+"T15:00:00Z"),endsAt:new Date(date+"T23:00:00Z"),
        responses:{create:{workerId,matchedAt:new Date(),acceptedAt:new Date()}}}});
      if(i===1){
        const receipt="%PDF-1.4\nPrivate expense fixture\n%%EOF";
        const submissionKey=randomUUID();
        assert.equal(await portal(staff,{action:"request",kind:"REIMBURSEMENT",subject:"Fixture expense",details:"Test expense document",category:"Parking",amount:"12.00",date,assignment:job.id,submissionKey,file:new Blob([receipt],{type:"application/pdf"})}),200);
        const record=await db.employeePortalRequest.findUniqueOrThrow({where:{submissionKey:workerId+":"+submissionKey}});
        assert.ok(!Buffer.from(record.receipt).includes(receipt));
        const link=api+"/portal?receipt="+record.id;
        for(const headers of [staff,owner]){
          const preview=await fetch(link,{headers});
          assert.equal(preview.status,200);
          assert.equal(await preview.text(),receipt);
          assert.match(preview.headers.get("cache-control"),/no-store/);
        }
        assert.equal((await fetch(link)).status,401);
      }
      const proposal={action:"late",requestId:job.id,clockIn:date+"T08:00",clockOut:date+"T16:30",
        mealStart:date+"T12:00",mealEnd:date+"T12:30",reason:"Test "+i};
      assert.equal(await workspace(staff,{...proposal,clockOut:date+"T07:00"}),409);
      assert.equal(await workspace(staff,proposal),200);
      assert.equal(await workspace(staff,proposal),409);
      const card=async()=> (await get("",staff)).cards.find(c=>c.requestId===job.id);
      const current=(await get("/admin",owner)).cards.find(c=>c.requestId===job.id&&c.workerId===workerId);
      assert.equal(current.ms,null);
      assert.equal(current.corrections.length,1);
      const review={action:"reviewLate",id:current.corrections[0].id,approve:true};
      assert.equal(await workspace(staff,review),401);
      assert.equal(await workspace(owner,review),200);
      assert.equal(await workspace(owner,review),409);
      assert.equal((await card()).ms,8*3600000);
      assert.equal(await workspace(staff,{action:"late",requestId:job.id,clockIn:date+"T07:45",clockOut:date+"T16:45",reason:"Adjust both"}),200);
      const pending=await card();
      assert.equal(pending.ms,8*3600000);
      const approve=i%2===0;
      assert.equal(await workspace(owner,{...review,approve,id:pending.corrections.find(c=>c.approved===null).id}),200);
      const final=await card();
      assert.equal(final.ms,(approve?8.5:8)*3600000);
      assert.equal(final.punches.length,4);
      const summary="/portal?summary=1";
      const help={action:"request",kind:"SUPPORT",subject:"CI "+randomUUID(),details:"Test only",category:"Technical support",submissionKey:(await get(summary,staff)).submissionKey};
      assert.equal(await portal(staff,help),200);
      assert.equal(await portal(staff,help),200);
      const matches=(await get(summary,owner)).requests.filter(r=>r.subject===help.subject);
      assert.equal(matches.length,1);
      const decision={action:"review",id:matches[0].id,status:"RESOLVED",version:matches[0].updatedAt};
      assert.equal(await portal(staff,decision),403);
      assert.equal(await portal(owner,decision),200);
      assert.equal(await portal(owner,decision),409);
      assert.equal((await get(summary,staff)).requests.find(r=>r.id===decision.id).status,"RESOLVED");
    });
  }finally{await db.$disconnect();}
});

async function prepareClearance(requestId){
  const {prisma:db}=createRequire(import.meta.url)("tsx/cjs/api").require("../src/lib/prisma.ts",import.meta.url);
  const {id:workerId,credentialChecklist}=await db.user.findUniqueOrThrow({where:{email:staffAccess[0]}});
  const order=await db.agencyRequest.findFirstOrThrow({where:requestId?{id:requestId}:{unit:"Night coverage"},include:{client:true}});
  const {clientId,client}=order;
  const scope=randomUUID();
  const checks=await db.agencyCheck.findMany({where:{workerId,active:true}});
  const files=await db.credential.findMany({where:{userId:workerId,deletedAt:null}});
  const existingChecks={id:{in:checks.map(c=>c.id)}},existingFiles={id:{in:files.map(f=>f.id)}};
  await db.user.update({where:{id:workerId},data:{credentialChecklist:["RN_LICENSE"]}});
  await db.agencyCheck.updateMany({where:existingChecks,data:{active:false}});
  await db.credential.updateMany({where:existingFiles,data:{deletedAt:new Date()}});
  const fixture=await db.credential.create({data:{userId:workerId,type:"RN_LICENSE",reviewStatus:"verified",credentialNumber:"fixture",expirationDate:new Date(Date.now()+86400000*730)}});
  await db.agencyCheck.createMany({data:[...new Set(["CLEARANCE",...client.clearanceKeys])].map(key=>({key,workerId,scope,facilityId:clientId,updatedBy:"fixture",completedOn:new Date(Date.now()-86400000)}))});
  const {prepareReview}=await import("./pacu-onboarding.mjs");
  const extra=await db.credential.create({data:{userId:workerId,type:"BLS",fileName:"test.pdf",reviewStatus:"verified",expirationDate:new Date(Date.now()+86400000*730)}});
  const review=await prepareReview(db,workerId,order);
  await review.finish();
  return async()=>{
    await review.restore();
    await db.credential.delete({where:{id:extra.id}});
    await db.agencyCheck.deleteMany({where:{workerId,scope}});
    await db.credential.delete({where:{id:fixture.id}});
    await db.agencyCheck.updateMany({where:existingChecks,data:{active:true}});
    await db.credential.updateMany({where:existingFiles,data:{deletedAt:null}});
    await db.user.update({where:{id:workerId},data:{credentialChecklist}});
  };
}

test("Audit regression for long corrections, weekly travel windows and mail retries",async()=>{
  const {require:load}=createRequire(import.meta.url)("tsx/cjs/api");
  const {plannedDates}=load("../src/lib/contract-calendar.ts",import.meta.url);
  const {correctionWarning}=load("../src/lib/time-sheet.ts",import.meta.url);
  const first=new Date("2027-03-08T16:00:00Z");
  const slots=plannedDates(first,3,"2027-03-15","19:00","07:00",2,first);
  assert.equal(slots.length,2);
  assert.equal(slots[0].startsAt.toISOString(),"2027-03-16T02:00:00.000Z");
  assert.equal(plannedDates(first,3,"2027-03-15","19:00","07:00",3,first),null);
  const punches=h=>[0,h].map(n=>({recordedAt:new Date(+slots[0].startsAt+n*3600000)}));
  assert.equal(correctionWarning(punches(12),slots[0]),"");
  assert.match(correctionWarning(punches(84),slots[0]),/84:00/);
  const {prisma:db}=load("../src/lib/prisma.ts",import.meta.url);
  const {enqueue,drainMail}=load("../src/lib/workflow-mail.ts",import.meta.url);
  const recipient=randomUUID()+"@example.invalid";
  const {id}=await enqueue(db,recipient,"Test","Test");
  await drainMail(async to=>to===recipient?"failed":"accepted");
  assert.equal((await db.workflowMail.findUniqueOrThrow({where:{id}})).attempts,1);
  await db.workflowMail.update({where:{id},data:{nextAttemptAt:new Date(0)}});
  let sent=0;
  const send=async to=>{if(to===recipient)sent++;return "accepted";};
  await Promise.all([drainMail(send),drainMail(send)]);
  assert.equal(sent,1);
  assert.equal(await db.workflowMail.count({where:{id}}),0);
});
