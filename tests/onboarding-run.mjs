import {PGlite} from '@electric-sql/pglite';
import {registerHooks,createRequire} from 'node:module';
import {randomBytes} from 'node:crypto';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const db=await PGlite.create();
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
    headers:async()=>current.headers,cookies:async()=>({get:()=>({value:session})})
  }};
  req.cache[req.resolve("next/cache")]={loaded:true,exports:{revalidatePath:()=>{}}};
  let invites=0;
  req.cache[req.resolve("../src/lib/staff-mail.ts")]={loaded:true,exports:{sendInvitation:async email=>{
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
  await client.staffEnrollment.create({data:{id:"app-1",email:"candidate@example.invalid",nurseType:"RN",
    firstName:"Synthetic",lastName:"Applicant",specialty:"PACU",preference:"Registry"}});
  const invite=()=>new Request("https://example.invalid/api/employee/admin/applications",{method:"POST",
    headers:{authorization:"Bearer "+owner},body:JSON.stringify({action:"invite",id:"app-1"})});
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
}
