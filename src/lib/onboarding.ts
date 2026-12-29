import {createHash} from "node:crypto";
import {checklist, clearanceIssues, daysLeft, requiredFor} from "./credential-tracker";
import {checkSelect} from "./check-catalog";
import {localDate,shift} from "./shift-time";
import {activationSkills} from "./activation-skills";
import type {Prisma,OnboardingEvent} from "@/generated/prisma/client";

export const personFields={
  id:true,nurseType:true,specialties:true,credentialChecklist:true,
  credentials:{where:{deletedAt:null},orderBy:{id:"asc"},select:{id:true,type:true,customName:true,
    reviewStatus:true,expirationDate:true,fileName:true,updatedAt:true}},
  agencyChecks:{where:{active:true},orderBy:{id:"asc"},select:checkSelect},
  assessments:{where:{closedAt:null},orderBy:{id:"asc"},select:{id:true,specialty:true,submittedAt:true,approvedAt:true,expires:true}},
  portalDocuments:{where:{archivedAt:null,kind:"OFFER"},orderBy:[{publishedAt:"desc"},{id:"desc"}],take:1,select:{id:true,title:true,publishedAt:true}}
} as const satisfies Prisma.UserSelect;
export const orderFields={id:true,unit:true,clientId:true,specialty:true,nurseType:true,startsAt:true,endsAt:true,weeks:true,
  weeklyHours:true,client:{select:{facilityName:true,clearanceKeys:true}}} as const;
type Person=Prisma.UserGetPayload<{select:typeof personFields}>;
type Order=Prisma.AgencyRequestGetPayload<{select:typeof orderFields}>;
const digest=(value:unknown)=>createHash("sha256").update(JSON.stringify(value)).digest("hex");
export type Command={step:string;action:string;due?:string;version:string};
type Action={id:string;label:string;reference?:string};
export function evaluate(p:Person,events:OnboardingEvent[],order:Order|null,now:Date,admin:boolean){
  const scope=order?.id??"";
  const through=order?.endsAt??now;
  const today=localDate(now);
  const version=digest([p,events,order,today]);
  const rows=checklist(p,now).rows;
  const checks=p.agencyChecks.filter(c=>!c.facilityId);
  const active=(c:Pick<typeof checks[number],"completedOn"|"expires">)=>!!c.completedOn&&daysLeft(c.completedOn,now)<=0&&(!c.expires||daysLeft(c.expires,through)>=0);
  const has=(key:string)=>checks.some(c=>c.key===key&&active(c));
  const open=(category:number)=>rows.filter(r=>r.category===category&&r.check&&r.key!=="SKILLS"&&!r.check.facilityId&&!active(r.check)).map(r=>r.name);
  const stages:{key:string;title:string;info:string;done:boolean;due:string;owner:string;actions:Action[];state:string;scope:string}[]=[];
  const latest=(step:string,site="")=>events.find(e=>e.scope===site&&e.step===step&&e.action!=="date");
  function stage(key:string,title:string,done:boolean,info:string,owner="Agency",actions:Action[]=[],site=""){
    const due=events.find(e=>e.scope===site&&e.step===key&&e.action==="date")?.due??"";
    const returned=latest(key,site)?.action==="return";
    const state=done?"Complete":returned?"Review again":due&&due<today?"Overdue":actions.length?"Action needed":"Pending";
    stages.push({key,title,done,info,owner,actions,due,state,scope:site});
  }
  const action=(id:string,label:string,reference?:string)=>({id,label,reference});
  const reset=action("return","Reopen for correction");
  stage("apply","Application received",true,"Staff account active. Keep your profile and specialties current.","Employee");
  const interview=latest("interview");
  const references=["RESUME","REFERENCES","HISTORY"].filter(k=>!has(k));
  if(checks.some(c=>c.key==="EDUCATION"&&!active(c)))references.push("Nursing education verification");
  const reviewed=interview?.action==="approve"&&!references.length;
  stage("interview","Interview and references",reviewed,references.length?"Agency verification needed: "+references.join(", "):"Review work history and professional references, then record the interview.",
    "Agency",admin?(reviewed?[reset]:!references.length?[action("approve","Confirm interview")]:[]):[]);
  const offer=latest("offer");
  const sent=events.find(e=>e.step==="offer"&&e.action==="issue");
  const doc=p.portalDocuments.find(d=>d.id===sent?.reference);
  const issued=!!(reviewed&&doc&&sent&&sent.id>(interview?.id??0)&&offer?.action!=="return");
  const accepted=issued&&offer?.action==="accept";
  const newest=p.portalDocuments[0];
  stage("offer","Conditional offer",accepted,issued?"Documents • "+doc!.title+". Confirm only after accepting the signed terms separately.":
    admin&&newest?"Confirm this is the conditional offer in Documents: "+newest.title:"Agency publishes a Conditional offer PDF in Documents.",
    issued&&!accepted?"Employee":"Agency",admin?(issued?[reset]:reviewed&&newest?[action("issue","Request acknowledgment",newest.id)]:[]):
      issued&&!accepted?[action("accept","I accepted the written offer"),action("return","Request changes")]:[]);
  const papers=latest("papers");
  const submitted=accepted&&!!papers&&papers.id>(offer?.id??0)&&["submit","approve"].includes(papers.action);
  const pendingI9=checks.some(c=>c.key==="I9"&&!active(c));
  const paperwork=submitted&&papers?.action==="approve"&&has("EMPLOYMENT")&&!pendingI9;
  stage("papers","Employment paperwork",paperwork,"Complete payroll forms through the approved secure channel. Confirm wage notice receipt and pay setup. Track I-9 deadlines separately."+(pendingI9?" Agency I-9 review pending.":""),
    submitted?"Agency":"Employee",admin?submitted?[...(!paperwork&&has("EMPLOYMENT")&&!pendingI9?[action("approve","Verify notice and payroll setup")]:[]),reset]:[]:
    accepted&&!submitted?[action("submit","Forms returned and notice received")]:[]);
  const background=["BACKGROUND","OIG","SAM"];
  stage("screen","Background and exclusions",accepted&&background.every(has),
    "Agency verifies screening authorization, Moore disposition and exclusion checks. No report details here.");
  const health=open(1);
  stage("health","Occupational health",accepted&&checks.some(c=>["PHYSICAL","CONCENTRA_PHYSICAL"].includes(c.key)&&active(c))&&!health.length,
    health.length?"Follow clinic instructions. Outstanding: "+health.join(", "):"Agency records occupational clearance from the approved provider.","Clinic and agency");
  const required=new Set([...requiredFor(p),...(p.nurseType==="RN"?["RN_LICENSE","BLS"]:[]),
    ...(order?.client.clearanceKeys??[]).filter(k=>rows.some(r=>r.key===k&&!r.check))]);
  const gaps=[...required].filter(key=>{
    const docs=p.credentials.filter(d=>d.type===key);
    return docs.length!==1||docs[0].reviewStatus!=="verified"||daysLeft(docs[0].expirationDate,through)<0||
      !["RN_LICENSE","LPN_LICENSE"].includes(key)&&!docs[0].fileName;
  });
  const units=order?[order.specialty]:p.specialties;
  const missing=activationSkills(p.nurseType,units,["AUTO"]).filter(k=>!p.assessments.some(a=>a.specialty===k&&a.submittedAt&&a.approvedAt&&a.expires&&daysLeft(a.expires,through)>=0));
  const clinical=order&&!p.agencyChecks.some(c=>c.key==="SKILLS"&&(!c.facilityId||c.facilityId===order.clientId)&&c.scope.split(":").at(-1)===order.specialty&&active(c));
  const needs=[...gaps,...missing.map(k=>k+" skills review"),...(clinical?["observed "+order!.specialty+" validation"]:[])];
  stage("skills","Credentials and competencies",accepted&&!needs.length,needs.length?"Verify: "+needs.join(", "):"Credentials and reviewed assessments checked through "+localDate(through)+". Observed validation is checked per order.","Employee and agency");
  const training=[...new Set([...open(3),...["HIPAA","INFECTION","MANDATORY"].filter(k=>!has(k))])];
  stage("training","Required training",accepted&&!training.length,training.length?"Training verification: "+training.join(", "):"Required training recorded. Report all paid training time.","Employee and agency");
  const ready=stages.every(s=>s.done);
  const review=latest("review");
  const approved=ready&&review?.action==="approve"&&review.id>(papers?.id??0);
  stage("review","Administrative review",approved,"Verify agency readiness, insurance, payroll funding and completed records before approval.",
    "Agency",admin?(approved?[reset]:ready?[action("approve","Confirm agency readiness")]:[]):[]);
  const site=latest("site",scope);
  const signature=digest([order,review?.id,p.credentials,p.assessments,p.agencyChecks.filter(c=>!c.facilityId||c.facilityId===order?.clientId)]);
  const outstanding=order?clearanceIssues(p,order,now):[];
  const valid=!!order&&order.endsAt>now&&order.nurseType===p.nurseType&&p.specialties.includes(order.specialty)&&!outstanding.length;
  const cleared=approved&&valid&&site?.action==="approve"&&site.reference===signature;
  stage("site","Facility clearance",cleared,!order?"Select an assignment to check facility requirements.":outstanding.length?
    "Needs review: "+outstanding.join(", "):"Verify written site approval, orientation, access, unit coverage and reporting contact.",
    "Agency",admin&&order?(cleared?[reset]:approved&&valid?[action("approve","Confirm written facility clearance",signature)]:[]):[],scope);
  const release=latest("release",scope);
  const eligible=cleared&&release?.action==="approve"&&release.id>(site?.id??0);
  stage("release","Eligible for assignment",eligible,eligible?"Ready for the normal assignment and acceptance process. This is not a booking.":"Agency checks the order, coverage, revised hours and backup plan before release.",
    "Agency",admin&&cleared?(eligible?[reset]:[action("approve","Release for this assignment",signature)]):[],scope);
  return {version,stages,eligible,today,order:order?order.client.facilityName+" · "+order.unit+" · "+shift(order):""};
}
