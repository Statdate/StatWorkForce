import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {createRequire} from "node:module";
const load=createRequire(import.meta.url)("tsx/cjs/api").require;
const {onboardingForUser,released}=load("../src/lib/data/onboarding.ts",import.meta.url);
const {activationSkills}=load("../src/lib/activation-skills.ts",import.meta.url);
const {localDate}=load("../src/lib/shift-time.ts",import.meta.url);
const day=86400000;

// Isolated fixture only. Existing browser tests supply their own nurse, license and site checks.
export async function prepareReview(db,workerId,order){
  const actorId=randomUUID(),admin={id:actorId,admin:true},nurse={id:workerId,admin:false};
  const now=new Date(Date.now()-day),expires=new Date(+order.endsAt+day*365);
  const keys=["RESUME","REFERENCES","HISTORY","EMPLOYMENT","BACKGROUND","OIG","SAM","PHYSICAL","HIPAA","INFECTION","MANDATORY","SKILLS"];
  await db.agencyCheck.createMany({data:keys.map(key=>({workerId,key,scope:actorId+(key==="SKILLS"?":"+order.specialty:""),completedOn:now,updatedBy:actorId}))});
  await db.skillAssessment.createMany({data:activationSkills(order.nurseType,[order.specialty],["AUTO"]).map(specialty=>({
    workerId,specialty,assignedBy:actorId,submittedAt:now,approvedAt:now,expires,ratings:[3]}))});
  await db.employeePortalDocument.create({data:{workerId,kind:"OFFER",title:"Mock offer",documentDate:now,data:Buffer.from("fixture"),publishedBy:actorId}});
  const before=await db.onboardingEvent.findMany({where:{workerId},select:{id:true}});
  const view=(actor,cmd)=>db.$transaction(tx=>onboardingForUser(tx,actor,workerId,order.id,cmd),{isolationLevel:"Serializable"});
  const save=async(actor,step,action,due)=>view(actor,{step,action,due,version:(await view(actor)).version});
  assert.equal((await view(nurse)).eligible,false);
  await assert.rejects(view(nurse,{step:"release",action:"approve",version:(await view(nurse)).version}),/not available/);
  await assert.rejects(db.$transaction(tx=>onboardingForUser(tx,nurse,"other",order.id)),/unavailable/);
  const stale=await view(admin);
  await save(admin,"interview","date",localDate(now));
  assert.equal((await view(nurse)).stages[1].state,"Overdue");
  await assert.rejects(view(admin,{step:"interview",action:"approve",version:stale.version}),/changed/);
  await save(admin,"interview","approve");
  await save(admin,"offer","issue");
  await save(nurse,"offer","accept");
  await save(nurse,"papers","submit");
  await save(admin,"papers","return");
  await save(nurse,"papers","submit");
  await save(admin,"papers","approve");
  const finish=async()=>{
    await save(admin,"review","approve");
    await save(admin,"site","approve");
    await save(admin,"release","approve");
    assert.equal((await view(nurse)).eligible,true);
    assert.equal(await released(db,workerId,order.id,new Date()),true);
  };
  const restore=async()=>{
    await db.onboardingEvent.deleteMany({where:{workerId,id:{notIn:before.map(x=>x.id)}}});
    await db.employeePortalDocument.deleteMany({where:{workerId,publishedBy:actorId}});
    await db.skillAssessment.deleteMany({where:{workerId,assignedBy:actorId}});
    await db.agencyCheck.deleteMany({where:{workerId,updatedBy:actorId}});
  };
  return {admin,nurse,save,view,finish,restore};
}

// Called only with an empty, disposable test database destroyed by the runner.
export async function runPilot(db){
  assert.equal(await db.user.count(),0,"Requires an empty disposable test database");
  const workerId="SYN-001",hospitalId="sw-agency-staff";
  const startsAt=new Date(Date.now()-4*3600000),endsAt=new Date(+startsAt+8*3600000);
  await db.hospital.create({data:{id:"test-site",name:"Mock hospital"}});
  await db.hospital.upsert({where:{id:hospitalId},update:{},create:{id:hospitalId,name:"Test staff"}});
  await db.user.create({data:{id:workerId,hospitalId,email:"nurse@example.invalid",firstName:"Mock",lastName:"PACU",accountType:"WORKER",badgeNumber:workerId,
    passwordHash:"disabled",specialties:["PACU"],credentialChecklist:["AUTO","ONBOARDING"]}});
  const client=await db.agencyHospital.create({data:{portalHospitalId:"test-site",facilityName:"DEMO-A",status:"ACTIVE_CLIENT",clearanceKeys:["PALS","ORIENTATION"]}});
  const order=await db.agencyRequest.create({data:{clientId:client.id,unit:"Phase I",specialty:"PACU",nurseType:"RN",quantity:1,startsAt,endsAt}});
  await db.agencyResponse.create({data:{workerId,requestId:order.id,interestedAt:new Date()}});
  for(const key of ["CLEARANCE","ORIENTATION"])await db.agencyCheck.create({data:{workerId,key,facilityId:client.id,scope:client.id+":",completedOn:new Date(Date.now()-day),updatedBy:"fixture"}});
  const doc=type=>({type,userId:workerId,fileName:"fixture.pdf",expirationDate:new Date(+endsAt+day*30),reviewStatus:"verified"});
  await db.credential.createMany({data:["BLS","ACLS","RN_LICENSE"].map(doc)});
  const {view,nurse,admin,save,finish}=await prepareReview(db,workerId,order);
  assert.match((await view(nurse)).stages[6].info,/PALS/);
  await assert.rejects(save(admin,"review","approve"),/not available/);
  await db.credential.create({data:doc("PALS")});
  const bls={userId:workerId,type:"BLS"};
  await db.credential.updateMany({where:bls,data:{expirationDate:new Date(+endsAt-2*day)}});
  assert.match((await view(admin)).stages[6].info,/BLS/);
  await db.credential.updateMany({where:bls,data:{expirationDate:new Date(localDate(endsAt))}});
  await finish();
  await save(admin,"release","return");
  assert.equal(await released(db,workerId,order.id,new Date()),false);
  await save(admin,"release","approve");
  assert.equal((await view(nurse)).stages.filter(s=>s.done).length,11);
  const other=await db.agencyRequest.create({data:{clientId:client.id,unit:"Phase II",specialty:"PACU",nurseType:"RN",quantity:1,startsAt,endsAt}});
  assert.equal(await released(db,workerId,other.id,new Date()),false);
  await assert.rejects(db.$transaction(tx=>onboardingForUser(tx,nurse,workerId,other.id)),/unavailable/);
  await db.credential.updateMany({where:bls,data:{reviewStatus:"correction"}});
  assert.equal(await released(db,workerId,order.id,new Date()),false);
  console.log("SYN-001: 11 stages, stale writes, role isolation, deadlines, corrections, missing PALS, BLS expiry, release, order isolation and recheck passed");
}
