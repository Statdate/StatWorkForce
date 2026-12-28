import {createRequire} from "node:module";
import assert from "node:assert/strict";
import {randomUUID,randomBytes} from "node:crypto";
assert.equal(process.env.GITHUB_ACTIONS,"true");
assert.equal(process.env.DATABASE_URL,"postgresql://postgres:postgres@localhost:5432/statworkforce");
const {require:load}=createRequire(import.meta.url)("tsx/cjs/api");
const {prisma:db}=load("../src/lib/prisma.ts",import.meta.url);
const {seal,unseal}=load("../src/lib/file-vault.ts",import.meta.url);
const {protectFiles}=load("../src/lib/secure-files.ts",import.meta.url);
const original=process.env.STAFF_FILE_KEY_V1;
const data=Buffer.from("%PDF-1.4\nSynthetic confidential fixture\n%%EOF");
const mime="application/pdf",id=randomUUID();
const {id:workerId}=await db.user.findFirstOrThrow();
const context=["credential",workerId,id,mime];
const bytes=seal(...context,data);
assert.notDeepEqual(bytes,seal(...context,data));
for(const pos of [0,12,43,54,bytes.length-1]){
  const copy=bytes.slice();copy[pos]^=1;
  assert.throws(()=>unseal(...context,copy));
}
for(let i=0;i<4;i++){
  const moved=[...context];moved[i]="different";
  assert.throws(()=>unseal(...moved,bytes));
}
delete process.env.STAFF_FILE_KEY_V1;
assert.throws(()=>seal(...context,data));
process.env.STAFF_FILE_KEY_V1=original;
await db.credential.create({data:{id,userId:workerId,type:"OTHER",fileData:data,fileMimeType:mime,expirationDate:new Date(),deletedAt:new Date()}});
await db.staffDocument.create({data:{id,workerId,data,mime,label:"fixture",uploadedBy:workerId}});
await db.employeePortalDocument.create({data:{id,workerId,data,kind:"PAY_STATEMENT",documentDate:new Date(),title:"fixture",publishedBy:workerId,archivedAt:new Date()}});
await db.employeePortalRequest.create({data:{id,workerId,receipt:data,receiptMime:mime,kind:"REIMBURSEMENT",category:"Parking",subject:"fixture",submissionKey:id,details:"fixture"}});
await protectFiles();
await protectFiles();
for(const [model,field,kind] of [[db.credential,"fileData","credential"],[db.staffDocument,"data","staff"],[db.employeePortalDocument,"data","document"],[db.employeePortalRequest,"receipt","receipt"]]){
  const row=await model.findUniqueOrThrow({where:{id}});
  assert.ok(!Buffer.from(row[field]).includes(data));
  assert.deepEqual(Buffer.from(unseal(kind,workerId,id,mime,row[field])),data);
  await assert.rejects(model.update({where:{id},data:{[field]:data}}));
  await model.delete({where:{id}});
}
process.env.STAFF_FILE_KEY_V1=randomBytes(32).toString("hex");
await assert.rejects(protectFiles(),/key mismatch/);
await db.$disconnect();
console.log("Verified encrypted migration for four file types, wrong key handling, record binding, tamper rejection and plaintext write blocking.");
