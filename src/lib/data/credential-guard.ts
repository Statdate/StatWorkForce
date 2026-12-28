import {duplicateTag} from "@/lib/file-vault";
import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { CREDENTIAL_TYPE_LABELS } from "@/lib/credential-types";

type Identity = {type:string; customName?:string|null};
const normalize=(value:string)=>value.trim().replace(/\s+/g," ").toUpperCase();
function credentialKey({type,customName}:Identity) {
  if(type!=="OTHER") return type;
  const name=normalize(customName??"");
  for(const [code,label] of Object.entries(CREDENTIAL_TYPE_LABELS)){
    if(code!=="OTHER" && [code,code.replaceAll("_"," "),normalize(label)].includes(name)) return code;
  }
  return "OTHER:"+name;
}

// Serialize all uploads by employee. A second request waits for the first commit
// before checking active records, even when that employee had no credentials yet.
export async function guardCredential(tx:Prisma.TransactionClient,userId:string,
  target:Identity|null,exceptId?:string,fileData?:Uint8Array<ArrayBuffer>|null) {
  await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
  const where={userId,deletedAt:null,...(exceptId?{id:{not:exceptId}}:{})};
  if(target){
    const records=await tx.credential.findMany({where,select:{type:true,customName:true}});
    const key=credentialKey(target);
    if(records.some(row=>credentialKey(row)===key))
      return "This credential is already listed. Edit or replace the existing document.";
  }
  if(fileData){
    const tag=duplicateTag(userId,fileData);
    const [duplicate]=await tx.$queryRaw<{id:string}[]>`
      SELECT id FROM "Credential" WHERE "userId"=${userId} AND "deletedAt" IS NULL
        AND id<>${exceptId??""} AND substring("fileData" from 9 for 32)=${tag} LIMIT 1`;
    if(duplicate)return "This file is already attached to another credential. Edit that entry instead.";
  }
  return null;
}
