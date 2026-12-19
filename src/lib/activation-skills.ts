import {specialties} from "./skills";

const mapping:Record<string,string[]>={
  PACU:["PACU"],PreOp:["PREOP"],Perioperative:["PREOP","OR","PACU"],OR:["OR"],
  ICU:["ICU"],Telemetry:["TELE"],"Med-Surg":["MEDSURG"],ED:["ED"],
  "Endoscopy / GI":["GI"],"Ambulatory surgery":["ASC"],
};

export function activationSkills(role:string,units:string[],plan:string[]){
  const requested=plan.includes("AUTO")
    ?role==="RN"?["RN",...units.flatMap(unit=>Object.hasOwn(mapping,unit)?mapping[unit]:[])]:[]
    :plan;
  return Object.keys(specialties).filter(code=>requested.includes(code));
}

export function readPlan(data:FormData){
  if(data.get("skillMode")!=="custom")return ["AUTO"];
  return Object.keys(specialties).filter(key=>data.getAll("skillCode").includes(key));
}
