// Versioned source-backed educational supplements. They are not CE credits or
// substitutes for employer-specific or facility-specific regulatory training.
type Question = { prompt: string; choices: readonly string[]; correct: number };
type Native = {
  kind: "native"; key: string; title: string; revision: number; source: string;
  video?: string; videoTitle?: string; transcript?: string; lessons: readonly string[];
  questions: readonly Question[]; note: string;
};
type External = { kind: "external"; key: string; title: string; source: string; note: string };
export type LearningCourse = Native | External;
export const learningCourses: readonly LearningCourse[] = [
  {
    kind:"native", key:"PRIVACY_AWARENESS", title:"Privacy and confidentiality foundations", revision:1,
    source:"https://www.hhs.gov/hipaa/for-professionals/privacy/laws-regulations/index.html",
    video:"https://www.youtube.com/embed/FKTHncn-5Vs", videoTitle:"HHS OCR: Your Health Information, Your Rights",
    note:"Agency awareness supplement only. Complete the separate HIPAA requirement with your employer and facility privacy policies.",
    lessons:[
      "Access patient information only for authorized job duties. Do not look up a person because you know them, are curious, or were asked by someone without authority.",
      "Keep information confidential: follow the facility's privacy and security procedures, use approved communication channels, and protect access credentials. Do not record patient details on personal devices or social media.",
      "If an inappropriate disclosure, lost device or access concern occurs, promptly use the facility's designated privacy or security reporting process and notify the agency through an approved secure channel. Never place patient information into the Stat Workforce support portal.",
      "Patients have rights concerning their health information. Direct requests to the designated facility privacy or records office and follow approved procedures."
    ],
    questions:[
      {prompt:"A friend asks you to check the chart of someone you both know. What is appropriate?",choices:["Look briefly if you do not share it","Access only when authorized for your job duties; decline the request","Ask another nurse to check"],correct:1},
      {prompt:"Which channel should you use for work-related patient information?",choices:["A personal messaging app","A personal social media account","A facility-approved secure channel"],correct:2},
      {prompt:"You suspect an unintended patient information disclosure. What should you do?",choices:["Promptly use the designated reporting process","Wait to see if someone complains","Post details in the agency support portal"],correct:0},
      {prompt:"A patient asks for a copy of their record. What should you do?",choices:["Send a photo from your phone","Follow the facility's records request procedure","Refuse all requests"],correct:1},
      {prompt:"Does this awareness module replace hospital-specific HIPAA training?",choices:["Yes","Only if no incident occurred","No; follow and complete employer and facility requirements"],correct:2}
    ]
  },
  {
    kind:"native", key:"HAND_HYGIENE_AWARENESS", title:"Infection prevention: hand hygiene foundations", revision:1,
    source:"https://www.cdc.gov/clean-hands/hcp/clinical-safety/",
    video:"https://stacks.cdc.gov/view/cdc/153790/cdc_153790_DS1.mp4", videoTitle:"CDC Project Firstline: Hand hygiene",
    transcript:"https://stacks.cdc.gov/view/cdc/153791",
    note:"CDC education supplement; not independent clearance for comprehensive infection prevention, exposure-control or facility-specific training.",
    lessons:[
      "Clean your hands immediately before patient contact and aseptic tasks, and after touching the patient, their surroundings, blood, body fluids or contaminated surfaces.",
      "Gloves do not replace hand hygiene. Clean your hands after removing gloves and follow local PPE requirements.",
      "Alcohol-based hand sanitizer is generally preferred for routine clinical care when hands are not visibly soiled; follow facility-specific precautions and product instructions.",
      "When hands are visibly soiled, wash with soap and water. Follow the facility's infection prevention procedures and ask the infection prevention team when special precautions apply."
    ],
    questions:[
      {prompt:"When should hand hygiene occur in relation to patient contact?",choices:["Only after the shift","Before and after patient contact","Only when gloves are unavailable"],correct:1},
      {prompt:"After removing gloves, what is appropriate?",choices:["Skip hand hygiene","Reuse the gloves","Perform hand hygiene"],correct:2},
      {prompt:"What should you do when hands are visibly soiled?",choices:["Wash with soap and water","Only wipe them on a towel","Put on gloves without cleaning"],correct:0},
      {prompt:"Before an aseptic task, what should you do?",choices:["Wait until afterward","Perform hand hygiene and follow facility procedure","Only clean hands if visibly dirty"],correct:1},
      {prompt:"Does completing this module establish complete infection-control or bloodborne pathogen compliance?",choices:["Yes","Yes, if the quiz is passed","No; other employer and facility requirements still apply"],correct:2}
    ]
  },
  {kind:"external",key:"HIPAA",title:"HIPAA and facility privacy training",source:"https://www.hhs.gov/hipaa/for-professionals/privacy/laws-regulations/index.html",note:"Use assigned employer/facility training. HHS reference is educational, not a certificate. Review evidence and applicable policies before clearance."},
  {kind:"external",key:"HARASSMENT",title:"California sexual harassment prevention",source:"https://calcivilrights.ca.gov/shpt/",note:"Free state interactive courses. Choose the applicable supervisor or nonsupervisor course; upload the official certificate. Agency reviews dates and required duration."},
  {kind:"external",key:"BLOODBORNE",title:"Bloodborne pathogens and exposure control",source:"https://dir.ca.gov/title8/5193.html",note:"Regulatory reference, not a standalone course. Applicable employees need employer-specific exposure control instruction and interactive questions. Upload evidence of completed approved training."},
  {kind:"external",key:"VIOLENCE",title:"Workplace violence prevention for nurses",source:"https://www.cdc.gov/niosh/docs/2013-155/default.html",note:"Free CDC/NIOSH course WB5032. Upload the completion certificate; the agency must also verify applicable California and site-specific training."},
  {kind:"external",key:"INFECTION",title:"Comprehensive infection prevention",source:"https://www.cdc.gov/project-firstline/",note:"CDC free supplemental resources. Complete employer- and facility-approved training; upload evidence for agency review."},
  {kind:"external",key:"FIRE",title:"Fire safety and emergency response",source:"https://www.osha.gov/etools/hospitals/facilities-management/fire-safety",note:"Reference only; complete the assigned facility emergency plan and any facility-required training."},
  {kind:"external",key:"OSHA",title:"Workplace safety orientation",source:"https://www.dir.ca.gov/dosh/",note:"Apply the employer and host facility safety program, with job-specific instruction. Upload records of approved training."},
];
export function learningCourse(key: string){return learningCourses.find(c=>c.key===key);}
export function scoreLearning(key:string,revision:number,answers:unknown){
  const course=learningCourse(key);
  if(!course||course.kind!=="native"||course.revision!==revision||!Array.isArray(answers)||answers.length!==course.questions.length)return null;
  if(answers.some((a,i)=>!Number.isInteger(a)||a<0||a>=course.questions[i].choices.length))return null;
  const correct=course.questions.filter((q,i)=>q.correct===answers[i]).length;
  return {correct,total:course.questions.length,passed:correct/course.questions.length>=0.8};
}
