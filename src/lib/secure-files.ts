import {prisma} from "./prisma";
import {keyCheck,seal,unseal} from "./file-vault";

const columns=[
  ["Credential","fileData","userId",'"fileMimeType"',"credential"],
  ["StaffDocument","data","workerId","mime","staff"],
  ["EmployeePortalRequest","receipt","workerId",'"receiptMime"',"receipt"],
  ["EmployeePortalDocument","data","workerId","'application/pdf'","document"]
] as const;

export async function protectFiles(){
  const verifier=keyCheck();
  await prisma.$executeRaw`INSERT INTO "FileVaultState" (id,verifier) VALUES (1,${verifier}) ON CONFLICT DO NOTHING`;
  const [state]=await prisma.$queryRaw<{verifier:string;completed:boolean}[]>`SELECT verifier,completed FROM "FileVaultState" WHERE id=1`;
  if(state.verifier!==verifier)throw Error("Document key mismatch. Restore the original key before starting.");
  if(state.completed)return;
  // Only fixed schema identifiers are interpolated. All record data is bound.
  // Lock each row and verify the round trip before replacing its bytes.
  for(const [table,column,owner,mime,kind] of columns){
    const field='"'+column+'"';
    const valid="(octet_length("+field+")>=68 AND substring("+field+" from 1 for 8)=convert_to('SWF-V001','UTF8'))";
    let count=0;
    while(await prisma.$transaction(async tx=>{
      const [row]=await tx.$queryRawUnsafe<{id:string;worker:string;mime:string|null;bytes:Uint8Array}[]>(
        'SELECT id,"'+owner+'" AS worker,'+mime+' AS mime,'+field+' AS bytes FROM "'+table+'" WHERE '+field+' IS NOT NULL AND NOT '+valid+' LIMIT 1 FOR UPDATE');
      if(!row)return false;
      const bytes=seal(kind,row.worker,row.id,row.mime,row.bytes);
      if(!Buffer.from(row.bytes).equals(unseal(kind,row.worker,row.id,row.mime,bytes)))throw Error("Document verification failed");
      await tx.$executeRawUnsafe('UPDATE "'+table+'" SET '+field+'=$1 WHERE id=$2',Buffer.from(bytes),row.id);
      return true;
    },{timeout:30000}))count++;
    // Fail closed on future writes even from older code paths.
    await prisma.$transaction(async tx=>{
      await tx.$queryRaw`SELECT id FROM "FileVaultState" WHERE id=1 FOR UPDATE`;
      const constraint="vault_"+table;
      const [existing]=await tx.$queryRaw<{found:boolean}[]>`SELECT EXISTS(SELECT 1 FROM pg_constraint WHERE conname=${constraint}) AS found`;
      if(!existing.found)await tx.$executeRawUnsafe('ALTER TABLE "'+table+'" ADD CONSTRAINT "'+constraint+'" CHECK ('+field+' IS NULL OR '+valid+')');
    },{timeout:30000});
    console.info("File protection verified",kind,count);
  }
  await prisma.$executeRaw`UPDATE "FileVaultState" SET completed=true WHERE id=1`;
}
