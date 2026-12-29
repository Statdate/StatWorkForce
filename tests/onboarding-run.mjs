import {PGlite} from '@electric-sql/pglite';
import {registerHooks,createRequire} from 'node:module';
import {randomBytes} from 'node:crypto';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const db=await PGlite.create();
await db.exec("SET TIME ZONE 'UTC'");
for(const dir of fs.readdirSync('prisma/migrations').sort().filter(x=>/^\d/.test(x))){
 try {await db.exec(fs.readFileSync('prisma/migrations/'+dir+'/migration.sql','utf8'))} catch(e){console.log(dir,e.message);process.exit(1)}
}
console.log('Migrations passed');
import {Duplex} from 'node:stream';
import {PrismaPg} from '@prisma/adapter-pg';
import {PrismaClient} from '../src/generated/prisma/client.ts';
class Memory extends Duplex{
 connect(){queueMicrotask(()=>this.emit('connect'))}
 setNoDelay(){}
 setKeepAlive(){}
 ref(){} unref(){}
 _read(){}
 _write(chunk,enc,cb){db.execProtocolRaw(chunk).then(r=>{if(r.length)this.push(Buffer.from(r));cb()},cb)}
}
const client=new PrismaClient({adapter:new PrismaPg({stream:()=>new Memory(),user:'postgres',database:'postgres',max:1,connectionTimeoutMillis:4000})});
try{

await (await import('./pacu-onboarding.mjs')).runPilot(client);
await testSessions();
}catch(e){console.error(e.message,e.stack?.slice(0,600));process.exit(1)}
process.exit(0)

// Run only in this standalone test process. Replace Next's request context, never the role checks.
async function testSessions(){
  globalThis.__prisma=client;
  process.env.SESSION_SECRET=randomBytes(32).toString('hex');
  process.env.AGENCY_ADMIN_EMAIL="owner@example.invalid";
  const req=createRequire(import.meta.url);
  registerHooks({resolve(specifier,context,next){return next(specifier==="server-only"?"next/dist/compiled/server-only/empty.js":specifier,context);}});
  let current,session;
  req.cache[req.resolve("next/headers")]={loaded:true,exports:{
    headers:async()=>current.headers,cookies:async()=>({get:()=>({value:session}),set:(_,v)=>{session=v}})
  }};
  req.cache[req.resolve("next/cache")]={loaded:true,exports:{revalidatePath:()=>{}}};
  req.cache[req.resolve("next/server")]={loaded:true,exports:{...req("next/server"),after:()=>{}}};
  let invites=0,activation;
  req.cache[req.resolve("../src/lib/staff-mail.ts")]={loaded:true,exports:{sendInvitation:async (email,link)=>{
    activation=link.split(".").pop();
    assert.equal(email,"candidate@example.invalid");invites++;return true;
  }}};
  const load=req;
  const {changeRequest,requestVersion}=load("../src/lib/data/manage-request.ts");
  const row=await client.agencyRequest.findFirstOrThrow({where:{unit:"Phase I"},include:{responses:true}});
  const form=new FormData();
  form.set("id",row.id);
  form.set("worker","SYN-001");
  form.set("action","confirm");
  form.set("version",requestVersion(row));
  const confirm=()=>client.$transaction(tx=>changeRequest(tx,form),{isolationLevel:"Serializable"});
  assert.match(await confirm(),/Clearance incomplete/);
  await client.credential.updateMany({where:{userId:"SYN-001",type:"BLS"},data:{reviewStatus:"verified"}});
  assert.match(await confirm(),/Complete onboarding/);
  const {onboardingForUser}=load("../src/lib/data/onboarding.ts");
  const review=cmd=>client.$transaction(tx=>onboardingForUser(tx,{id:"synthetic-owner",admin:true},"SYN-001",row.id,cmd));
  for(const step of ["site","release"])await review({step,action:"approve",version:(await review()).version});
  assert.match(await confirm(),/Volunteer confirmed/);
  assert.match(await confirm(),/Request changed/);
  assert.equal(await client.agencyResponse.count({where:{acceptedAt:{not:null}}}),1);
  console.log("Remaining-hours volunteer: expired approval rejected, re-review required, single confirmation passed");
  const {ownerToken,createMobileToken}=load("../src/lib/session.ts",import.meta.url);
  const route=load("../src/app/api/employee/onboarding/route.ts",import.meta.url);
  const id="synthetic-owner",hospitalId="stat-workforce-agency";
  await client.hospital.create({data:{id:hospitalId,name:"Test owner"}});
  await client.user.create({data:{id,email:process.env.AGENCY_ADMIN_EMAIL,firstName:"Demo",lastName:"Owner",
    hospitalId,badgeNumber:"SW-OWNER-001",passwordHash:"disabled",accountType:"ADMIN"}});
  const owner=await ownerToken(id,null);
  const staff=await createMobileToken("SYN-001","WORKER",null);
  const applications=load("../src/app/api/employee/admin/applications/route.ts");
  const {applyForWork,activateStaff}=load("../src/app/enrollment.ts");
  const asForm=values=>{const f=new FormData();for(const [k,v] of Object.entries(values))f.set(k,v);return f};
  const email="candidate@example.invalid", password=randomBytes(22).toString("hex");
  const applied=await applyForWork({},asForm({email,nurseType:"RN",firstName:"Synthetic",lastName:"Applicant",
    specialty:"PACU",preference:"Registry",newPassword:password,confirmation:password}));
  assert.ok(applied.message,applied.error);
  const application=await client.staffEnrollment.findUniqueOrThrow({where:{email}});
  const login=async()=>load("../src/app/api/employee/token/route.ts").POST(new Request("https://example.invalid/api/employee/token",{method:"POST",body:JSON.stringify({email,password})}));
  assert.equal((await login()).status,403);
  const invite=()=>new Request("https://example.invalid/api/employee/admin/applications",{method:"POST",
    headers:{authorization:"Bearer "+owner},body:JSON.stringify({action:"invite",id:application.id})});
  current=invite();
  assert.equal((await (await applications.GET()).json()).applications.length,1);
  assert.equal((await applications.POST(current)).status,200);
  assert.equal((await applications.POST(invite())).status,409);
  assert.equal(invites,1);
  current=new Request("https://example.invalid",{headers:{authorization:"Bearer "+staff}});
  assert.equal((await applications.GET()).status,403);
  console.log("Pending applications: owner invitation, duplicate rejection and employee denial passed");
  const webOwner=await createMobileToken(id,"ADMIN",null);
  const request=async(token,worker,body,cookie,status=200)=>{
    session=cookie;
    const method=body?"POST":"GET";
    current=new Request("https://example.invalid/api/employee/onboarding"+(worker?"?worker=SYN-001":""),{
      method,headers:{"x-onboarding":"1",...(token?{authorization:"Bearer "+token}:{})},body:body?JSON.stringify(body):undefined});
    const response=await route[method](current);
    assert.equal(response.status,status);
    return response.json();
  };
  await request(null,false,null,null,401);
  await request(staff,true,null,null,403);
  const a=await request(null,true,null,webOwner);
  // Exercise the actual mobile client wrapper with in-process transport and synthetic token storage.
  let token=owner;
  const ts=req("typescript");
  const clientCode=ts.transpileModule(fs.readFileSync("mobile/src/lib/api.ts","utf8"),{
    compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
  }).outputText;
  const mobile={};
  const transport=async(url,options)=>{
    current=new Request(url,options);
    assert.equal(new URL(url).pathname,"/api/employee/onboarding");
    session=undefined;
    return route[current.method](current);
  };
  const mockRequire=name=>{
    if(name==="react-native")return {Platform:{OS:"ios"}};
    if(name==="@/lib/storage")return {getItem:async()=>token};
    if(name==="base64-js")return {};
    throw new Error("Unexpected mobile import "+name);
  };
  const {runInNewContext}=await import("node:vm");
  runInNewContext(clientCode,{exports:mobile,require:mockRequire,fetch:transport,process:{env:{EXPO_PUBLIC_API_URL:"https://example.invalid"}}});
  const b=await mobile.onboarding("SYN-001","");
  assert.equal(a.version,b.version);
  const date={step:"training",action:"date",due:"2027-01-12",version:b.version};
  await mobile.onboarding("SYN-001","",date);
  const web=await request(null,false,null,staff);
  assert.equal(web.stages[7].due,date.due);
  assert.equal(web.admin,false);
  assert.equal(web.version,(await request(staff,false)).version);
  await request(null,true,date,webOwner,409);
  await request(null,true,{...date,version:web.version,due:"2027-01-13"},webOwner);
  token=staff;
  assert.equal((await mobile.onboarding("","")).stages[7].due,"2027-01-13");
  await assert.rejects(mobile.onboarding("other",""),/Unavailable/);
  console.log("Cookie and bearer sessions: owner and employee sync, access restrictions and stale update rejection passed");
  current=new Request("https://example.invalid/activate");
  session=undefined;
  const activationForm=asForm({email,password,token:activation});
  await assert.rejects(activateStaff({},activationForm),e=>e.digest?.includes("/worker"));
  assert.ok((await activateStaff({},activationForm)).error);
  assert.equal((await request(null,false,null,session)).admin,false);
  const signed=await login();
  assert.equal(signed.status,200);
  const account=await signed.json();
  const workerId=account.user.id;
  assert.ok(account.token);
  const assessments=await client.skillAssessment.findMany({where:{workerId}});
  assert.ok(assessments.some(a=>a.specialty.includes("PACU")),JSON.stringify(assessments.map(a=>a.specialty)));
  console.log("Public application, pending login denial, single use activation, web session, mobile login and skills assignment passed");
  process.env.STAFF_FILE_KEY_V1=randomBytes(32).toString("hex");
  const employee=load("../src/app/api/employee/route.ts");
  const {employeeSkills}=load("../src/lib/data/employee.ts");
  for(const skill of (await employeeSkills(workerId)).items){
    const sendRatings=async rating=>{
      current=new Request("https://example.invalid/api/employee",{method:"POST",headers:{authorization:"Bearer "+account.token},
        body:JSON.stringify({action:"skills",id:skill.id,version:skill.version,attest:true,ratingProtocol:"canonical",
          questionnaireRevision:skill.questionnaireRevision,ratings:skill.questionnaire.ratings.map(()=>rating)})});
      return employee.POST(current);
    };
    assert.equal((await sendRatings(-1)).status,409);
    const submitted=await sendRatings(3);
    assert.equal(submitted.status,200,await submitted.text());
    assert.equal((await sendRatings(3)).status,409);
    console.log(skill.title,skill.questionnaire.ratings.length,"ratings, incomplete and repeat submission guards passed");
  }
  const upload=async bytes=>{
    const f=asForm({type:"BLS",op:"create",issuingBody:"Synthetic",credentialNumber:"SYN",expirationDate:"2028-01-01"});
    f.set("file",new File([bytes],"test.pdf",{type:"application/pdf"}));
    current=new Request("https://example.invalid/api/employee",{method:"POST",headers:{authorization:"Bearer "+account.token},body:f});
    return employee.POST(current);
  };
  assert.equal((await upload("invalid")).status,400);
  const pdf="%PDF-1.4\nTest credential\n%%EOF";
  const result=await upload(pdf);
  assert.equal(result.status,200,await result.text());
  const doc=await client.credential.findFirstOrThrow({where:{userId:workerId,type:"BLS"}});
  assert.equal(doc.reviewStatus,"pending");
  assert.equal(Buffer.from(load("../src/lib/file-vault.ts").unseal("credential",workerId,doc.id,"application/pdf",doc.fileData)).toString(),pdf);
  assert.equal((await upload(pdf)).status,400);
  console.log("Invalid PDF rejection, encrypted upload, pending review, retrieval and duplicate guard passed");
  // Finish the newly activated applicant's first shift. All outside reviews are synthetic.
  const start=new Date(Date.now()-3600000);
  const order=await client.agencyRequest.create({data:{clientId:row.clientId,unit:"PACU",specialty:"PACU",nurseType:"RN",
    quantity:1,startsAt:start,endsAt:new Date(+start+8*3600000)}});
  await client.agencyResponse.create({data:{workerId,requestId:order.id,interestedAt:new Date()}});
  const check=async (admin,step,action)=>{
    const actor={admin,id:admin?id:workerId};
    return client.$transaction(async tx=>{
      const view=()=>onboardingForUser(tx,actor,workerId,order.id);
      if(!step)return view();
      return onboardingForUser(tx,actor,workerId,order.id,{step,action,version:(await view()).version});
    });
  };
  const completedOn=new Date(Date.now()-86400000);
  const complete=keys=>client.agencyCheck.updateMany({where:{workerId,key:{in:keys}},data:{completedOn}});
  await complete(["HISTORY","REFERENCES","RESUME"]);
  await assert.rejects(check(true,"interview","approve"),/not available/);
  await complete(["EDUCATION"]);
  await check(true,"interview","approve");
  const portal=load("../src/app/api/employee/portal/route.ts");
  const publish=async(kind,title)=>{
    const f=asForm({action:"publish",kind,workerId,title,date:"2026-12-29"});
    f.set("file",new File([pdf],"fixture.pdf",{type:"application/pdf"}));
    current=new Request("https://example.invalid/api/employee/portal",{method:"POST",headers:{authorization:"Bearer "+owner,"x-employee-portal":"1"},body:f});
    const published=await portal.POST(current);
    assert.equal(published.status,200,await published.text());
  };
  await publish("OFFER","Synthetic offer");
  await check(true,"offer","issue");
  await check(false,"offer","accept");
  await check(false,"papers","submit");
  await complete(["EMPLOYMENT"]);
  await assert.rejects(check(true,"papers","approve"),/not available/);
  await complete(["I9"]);
  await check(true,"papers","approve");
  assert.equal((await check(false)).stages[4].done,false);
  await complete(["BACKGROUND","OIG","SAM"]);
  assert.equal((await check(false)).stages[4].done,true);
  assert.equal((await check(false)).stages[5].done,false);
  await client.agencyCheck.updateMany({where:{workerId},data:{completedOn}});
  await client.agencyCheck.createMany({data:["CLEARANCE","ORIENTATION","SKILLS"].map(key=>({
    workerId,key,facilityId:order.clientId,scope:order.clientId+":"+(key==="SKILLS"?"PACU":""),completedOn,updatedBy:id}))});
  await client.skillAssessment.updateMany({where:{workerId,submittedAt:{not:null}},data:{approvedAt:new Date()}});
  await client.credential.update({where:{id:doc.id},data:{reviewStatus:"verified"}});
  await client.credential.createMany({data:["RN_LICENSE","ACLS","PALS"].map(type=>({userId:workerId,type,fileName:"fixture.pdf",expirationDate:new Date("2028-01-01"),reviewStatus:"verified"}))});
  await check(true,"review","approve");
  await check(true,"site","approve");
  await check(true,"release","approve");
  assert.equal((await check(false)).eligible,true);
  form.set("worker",workerId);
  form.set("id",order.id);
  form.set("version",requestVersion(await client.agencyRequest.findUniqueOrThrow({where:{id:order.id},include:{responses:true}})));
  assert.match(await confirm(),/Volunteer confirmed/);
  console.log("New applicant: education and I-9 gates, offer, screening, health, training, release and confirmation passed");
  const clock=load("../src/app/api/employee/clock/route.ts");
  const [{now}]=await client.$queryRaw`SELECT clock_timestamp() AS now`;
  assert.ok(Math.abs(+now-Date.now())<5000,"Database clock mismatch");
  const punch=async(kind,sequence,auth=account.token)=>{
    current=new Request("https://example.invalid/api/employee/clock",{method:"POST",headers:{authorization:"Bearer "+auth},body:JSON.stringify({kind,sequence,requestId:order.id})});
    return clock.POST(current);
  };
  assert.equal((await punch("IN",1,staff)).status,409);
  assert.equal((await punch("MEAL_START",1)).status,409);
  for(const [i,k] of ["IN","MEAL_START","MEAL_END","OUT"].entries()){
    const response=await punch(k,i+1);
    assert.equal(response.status,200,await response.text());
    assert.equal((await punch(k,i+1)).status,409);
  }
  const {timecards}=load("../src/lib/data/agency-clock.ts");
  const [card]=await timecards(workerId);
  assert.equal(card.state,"Completed");
  assert.equal(card.punches.length,4);
  assert.ok(card.ms>0);
  assert.equal((await timecards()).find(c=>c.requestId===order.id).ms,card.ms);
  console.log("Clock in, meal out and in, clock out, duplicate rejection and admin/employee time totals passed");
  // A separate simulated prior shift exercises real durations without changing original punches.
  const atMinute=m=>new Date(+start-86400000+m*60000);
  const prior=await client.agencyRequest.create({data:{clientId:row.clientId,unit:"PACU",specialty:"PACU",nurseType:"RN",
    quantity:1,startsAt:atMinute(0),endsAt:atMinute(510)}});
  await client.agencyResponse.create({data:{workerId,requestId:prior.id,interestedAt:atMinute(-60),
    acceptedAt:atMinute(-45),matchedAt:atMinute(-30)}});
  const proposal=await client.latePunch.create({data:{workerId,requestId:prior.id,reason:"Synthetic missing shift",
    clockIn:atMinute(0),mealStart:atMinute(240),mealEnd:atMinute(270),clockOut:atMinute(510)}});
  const priorHours=async who=>(await timecards(who)).find(c=>c.requestId===prior.id).ms/3600000;
  for(const who of [workerId,undefined]) assert.equal(await priorHours(who),0);
  await client.latePunch.update({where:{id:proposal.id},data:{approved:true,reviewedAt:new Date(),reviewedBy:id}});
  for(const who of [workerId,undefined]) assert.equal(await priorHours(who),8);
  console.log("Simulated correction: pending zero, approved 8 hours after lunch for both roles");
  await publish("PAY_STATEMENT","Synthetic statement");
  const statementId=(await client.employeePortalDocument.findFirstOrThrow({where:{kind:"PAY_STATEMENT"}})).id;
  const download=async token=>{
    current=new Request("https://example.invalid/api/employee/portal?document="+statementId,{headers:{authorization:"Bearer "+token}});
    return portal.GET(current);
  };
  assert.equal((await download(staff)).status,404);
  assert.equal(await (await download(account.token)).text(),pdf);
  console.log("Mock pay statement published, read by correct employee and denied to unrelated employee");
  const {seal,unseal}=load("../src/lib/file-vault.ts");
  await (await import("./vault-checks.mjs")).verifyVault(client,seal,unseal,load("../src/lib/secure-files.ts").protectFiles);
  console.log("Four encrypted file migrations, tampering, incorrect key and plaintext rejection passed");
}
