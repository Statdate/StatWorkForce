import "server-only";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { z } from "zod";
import { corsJson } from "@/lib/cors";
import { sections, levels, declaration, skills } from "@/lib/skills";
import { localDate, shift, checkDates, day, type Window } from "@/lib/shift-time";

// Random 144-bit sample access codes. No database identities, session JWTs,
// notification tokens, uploaded file contents or outbound communications.
const codes = new Map([
  ["review@statworkforce.invalid","54475fc5112d7e7c8b0668eb46d6067c0b5caf22cb97404803bb1509a1a1741c"],
  ["tester@statworkforce.invalid","ce754b9eac3ccdba25b27026135957ac488733c0cd897d391b05c03b311861e3"],
]);
const sunset = Date.parse("2027-03-20T00:00:00Z");
const json = (data:unknown,status=200)=>corsJson(data,{status,headers:{"Cache-Control":"no-store"}});
const invalid = ()=>json({error:"Check your sample data and try again."},400);
type Reply = {interestedAt:string|null;matchedAt:string|null;acceptedAt:string|null};
type DocumentRow = {id:string;type:string;customName:string;expirationDate:string;updatedAt:string;issuingBody:string;credentialNumber:string;fileName:string|null;reviewStatus:string};
function sample(email:string) {
  const now = new Date().toISOString();
  const user = {id:"sample-"+randomUUID(),firstName:"Sample",lastName:"Nurse",accountType:"WORKER"};
  const jobs = [false,true].map((travel,i)=>{
    const start=Date.now()+(3+i*10)*day;
    return {id:"sample-"+i,agencyListing:travel,specialty:"PACU",unit:"Recovery",nurseType:"RN",
      startsAt:new Date(start).toISOString(),endsAt:new Date(start+12*3600000).toISOString(),
      weeks:travel?13:null,weeklyHours:travel?36:null,remaining:i,
      client:{facilityName:"Sample Medical Center",city:"Los Angeles",state:"CA"},
      response: travel?null:{interestedAt:null,matchedAt:now,acceptedAt:null} as Reply|null};
  });
  const assessment = {id:"sample-rn",title:"General RN",sections:sections("RN"),
    ratings:skills("RN").map(()=>-1),revision:1,version:now,
    submittedAt:null as string|null,approvedAt:null,closedAt:null,expires:null};
  const data = {profile:{...user,email,phone:"",specialties:["PACU"],serviceUnits:[],nurseType:"RN",pushRegistry:true,pushTravel:true},
    jobs,skills:{levels,declaration,items:[assessment]},credentials:[] as DocumentRow[],cards:[],checklist:[],
    notifications:[{id:"sample",type:"sample",title:"Private beta · Sample data only",
      body:"Use fictional information and sample documents only. Sign in again to reset.",sentAt:now}]};
  return {user,data,expires:Date.now()+day/2,hours:[] as (Window & {id:string;date:string;label:string})[]};
}
// Single-process, short-lived demo. A restart invalidates these opaque tokens.
type Session = ReturnType<typeof sample>;
const runtime = globalThis as typeof globalThis & {swSampleSessions?:Map<string,Session>};
const sessions = runtime.swSampleSessions ??= new Map<string,Session>();
export function betaLogin(email:string,password:string) {
  const key=email.toLowerCase();
  const digest=codes.get(key);
  if(!digest)return null;
  if(Date.now()>=sunset || password.length!==36 || createHash("sha256").update(password).digest("hex")!==digest)
    return json({error:"Invalid or expired beta login."},401);
  for(const [k,s] of sessions)if(s.expires<=Date.now())sessions.delete(k);
  if(sessions.size>=100)return json({error:"Please try again later."},429);
  const token="sample_"+randomBytes(32).toString("hex");
  const session=sample(key);
  sessions.set(token,session);
  return json({token,user:session.user});
}
export async function betaRequest(request:Request,route:"identity"|"push"|"availability"|"employee") {
  const header=request.headers.get("authorization");
  if(!header?.startsWith("Bearer sample_"))return null;
  const s=sessions.get(header.slice(7));
  if(!s || s.expires<=Date.now() || Date.now()>=sunset)return json({error:"Sign in again."},401);
  if(route==="identity")return json(s.user);
  if(route==="push")return json({ok:true});
  if(route==="availability")return hours(s,request);
  if(request.method==="GET")return json(s.data);
  try {
    if(request.headers.get("content-type")?.includes("multipart/form-data")){
      if(Number(request.headers.get("content-length"))>11*1024*1024)return invalid();
      return documentChange(s,await request.formData());
    }
    const b=await request.json();
    if(b?.action==="profile"){
      const values=z.object({phone:z.string().max(40),pushRegistry:z.boolean(),pushTravel:z.boolean()}).parse(b);
      Object.assign(s.data.profile,values);
      return json({ok:true});
    }
    const item=s.data.skills.items[0];
    if(b?.action==="skills" && b.id===item.id && item.version===b.version && !item.submittedAt){
      const ratings=z.array(z.number().int().min(-1).max(4)).length(item.ratings.length).parse(b.ratings);
      if(b.attest && ratings.includes(-1))return json({error:"Rate every skill before submitting."},400);
      item.ratings=ratings;
      item.version=new Date().toISOString();
      if(b.attest)item.submittedAt=item.version;
      return json({version:item.version});
    }
    const job=s.data.jobs.find(j=>j.id===b?.id);
    if(!job)return invalid();
    if(b.action==="interest" && job.agencyListing){
      job.response=b.withdraw?null:{interestedAt:new Date().toISOString(),matchedAt:null,acceptedAt:null};
      return json({message:"Sample interest updated."});
    }
    if(b.action==="offer" && job.response?.matchedAt && b.offer===job.response.matchedAt && !job.response.acceptedAt){
      if(b.decision==="accept")job.response.acceptedAt=new Date().toISOString();
      else if(b.decision==="decline")s.data.jobs=s.data.jobs.filter(j=>j!==job);
      else return invalid();
      return json({message:"Sample response recorded."});
    }
    return invalid();
  } catch {return invalid();}
}
function documentChange(s:Session,form:FormData){
  const rows=s.data.credentials;
  const field=(name:string)=>String(form.get(name)??"").slice(0,120);
  const row=rows.find(r=>r.id===field("id"));
  if(field("op")==="delete" && row){
    rows.splice(rows.indexOf(row),1);
    return json({ok:true});
  }
  const type=field("type"),customName=field("customName"),expirationDate=field("expirationDate");
  if(!type || !z.iso.date().safeParse(expirationDate).success || rows.length>=50 && !row)return invalid();
  if(rows.some(r=>r!==row && r.type===type && (type!=="OTHER" || r.customName===customName)))
    return json({error:"Update the existing sample credential."},400);
  const values={type,customName,expirationDate,issuingBody:field("issuingBody"),credentialNumber:field("credentialNumber"),
    updatedAt:new Date().toISOString(),reviewStatus:"pending",fileName:form.has("file")?"Sample only · file discarded":row?.fileName??null};
  if(row)Object.assign(row,values);
  else rows.push({id:randomUUID(),...values});
  return json({ok:true});
}
async function hours(s:Session,req:Request){
  const now=new Date();
  if(req.method==="GET")return json({today:localDate(now),saved:s.hours});
  const b=await req.json().catch(()=>null);
  if(typeof b?.remove?.id==="string"){
    const count=s.hours.length;
    s.hours=s.hours.filter(h=>h.id!==b.remove.id);
    return json({removed:count-s.hours.length});
  }
  const parsed=z.object({dates:z.array(z.iso.date()).max(366),start:z.string().max(5),end:z.string().max(5)}).safeParse(b);
  if(!parsed.success)return invalid();
  const {dates,start,end}=parsed.data;
  const {ready,skipped}=checkDates(dates,start,end,s.hours,now);
  if(s.hours.length+ready.length>500)return invalid();
  const added=ready.map(h=>({...h,id:randomUUID(),label:shift(h)}));
  s.hours.push(...added);
  return json({added,skipped});
}
