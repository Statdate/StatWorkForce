import {createCipheriv,createDecipheriv,createHmac,hkdfSync,randomBytes} from "node:crypto";

export type Category="credential"|"staff"|"receipt"|"document";
export const newFileId=()=>randomBytes(16).toString("hex");
const prefix=Buffer.from("SWF-V001");
function key(purpose:string){
  const raw=process.env.STAFF_FILE_KEY_V1;
  if(!raw||!/^[a-f0-9]{64}$/.test(raw))throw Error("Document key unavailable");
  return Buffer.from(hkdfSync("sha256",Buffer.from(raw,"hex"),prefix,purpose,32));
}
export const keyCheck=()=>createHmac("sha256",key("check")).update(prefix).digest("hex");
export const duplicateTag=(worker:string,bytes:Uint8Array)=>
  createHmac("sha256",key("duplicate")).update(JSON.stringify([worker])).update(bytes).digest();

// Header = version, worker-specific duplicate tag, random 96-bit nonce.
// Authenticate the header and row identity before releasing any plaintext.
function context(header:Buffer,kind:Category,worker:string,id:string,mime:string|null){
  return Buffer.concat([header,Buffer.from(JSON.stringify([kind,worker,id,mime]))]);
}
export function seal(kind:Category,worker:string,id:string,mime:string|null,bytes:Uint8Array){
  const nonce=randomBytes(12);
  const header=Buffer.concat([prefix,kind==="credential"||kind==="staff"?duplicateTag(worker,bytes):randomBytes(32),nonce]);
  const cipher=createCipheriv("aes-256-gcm",key("content"),nonce,{authTagLength:16});
  cipher.setAAD(context(header,kind,worker,id,mime));
  return new Uint8Array(Buffer.concat([header,cipher.update(bytes),cipher.final(),cipher.getAuthTag()]));
}
export function unseal(kind:Category,worker:string,id:string,mime:string|null,bytes:Uint8Array){
  const input=Buffer.from(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if(input.length<68||!input.subarray(0,8).equals(prefix))throw Error("Document unavailable");
  const cipher=createDecipheriv("aes-256-gcm",key("content"),input.subarray(40,52),{authTagLength:16});
  cipher.setAAD(context(input.subarray(0,52),kind,worker,id,mime));
  cipher.setAuthTag(input.subarray(-16));
  return new Uint8Array(Buffer.concat([cipher.update(input.subarray(52,-16)),cipher.final()]));
}
