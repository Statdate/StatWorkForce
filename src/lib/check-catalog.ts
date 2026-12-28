export const categories=[
  "Professional credentials","Occupational health","Background and employment screening",
  "Competency and training","Facility-specific requirements",
];
export const catalog: Record<string,string>[]=[
  {
    REFERENCES:"Professional references",
    EDUCATION:"Nursing education verification", HISTORY:"Employment history", RESUME:"Résumé",
  },
  {
    HBSAB:"Hepatitis B surface antibody, quantitative (8475)", MMR_TITER:"MMR titer (5259)",
    VZV_IGG:"Varicella-zoster IgG antibody (4439SB)", TB_SKIN:"TB skin test",
    HBV_1:"Hepatitis B vaccine dose 1",HBV_2:"Hepatitis B vaccine dose 2",HBV_3:"Hepatitis B vaccine dose 3",
    MMR_VAX:"MMR vaccine", VARICELLA_VAX:"Varicella vaccine", CHEST_XR:"Chest X-ray, one view",
    AUDIOGRAM:"Audiogram",VISION:"Vision acuity (Titmus)",RESP_FORM:"OSHA respirator questionnaire",
    FIT_QUAL:"Qualitative respirator fit test",CONCENTRA_PHYSICAL:"Concentra standard physical",
    PHYSICAL:"Physical examination", TB:"TB screening", MMR:"MMR documentation", VARICELLA:"Varicella documentation",
    HEP_B:"Hepatitis B documentation", TDAP:"Tdap documentation", FLU:"Influenza documentation",
    COVID:"COVID-19 documentation", FLU_DECLINATION:"Influenza vaccine declination",
    COVID_DECLINATION:"COVID-19 vaccine declination", FIT:"Respirator fit testing", DRUG:"Drug screening",
  },
  {
    BACKGROUND:"Criminal background check", OIG:"OIG exclusion screening", SAM:"SAM exclusion screening",
    I9:"I-9 employment eligibility", EMPLOYMENT:"Required employment documentation",
  },
  {
    SKILLS:"Observed specialty skills validation", KNOWLEDGE:"Clinical knowledge assessment", MANDATORY:"Mandatory education", REMEDIATE:"Remediation and reassessment", MEDICATION:"Medication competency", ANNUAL:"Annual competency assessment",
    PRIVACY_AWARENESS:"Privacy and confidentiality awareness", HAND_HYGIENE_AWARENESS:"Hand hygiene awareness",
    HARASSMENT:"Sexual harassment prevention", BLOODBORNE:"Bloodborne pathogens and exposure control training",
    HIPAA:"HIPAA training", OSHA:"OSHA training", INFECTION:"Infection prevention", FIRE:"Fire safety",
    VIOLENCE:"Workplace violence prevention",
  },
  {
    CLEARANCE:"Facility clearance review", ORIENTATION:"Hospital orientation", EHR:"EHR competency", POLICIES:"Facility policies and acknowledgments",
    UNIT:"Unit-specific competency",
  },
];
export const categoryOf=(key:string)=>catalog.findIndex(group=>Object.hasOwn(group,key));
export const license=(key:string)=>key==="RN_LICENSE" || key==="LPN_LICENSE";
export const isDeclination=(key:string)=>key==="FLU_DECLINATION"||key==="COVID_DECLINATION";
export const checkSelect={signedAt:true,id:true,key:true,scope:true,facilityId:true,facility:{select:{facilityName:true}},completedOn:true,expires:true,updatedAt:true} as const;
export type Check={signedAt?:Date|null;id:string;key:string;scope:string;facilityId:string|null;facility:{facilityName:string}|null;completedOn:Date|null;expires:Date|null;updatedAt:Date};
export function checkName(c:Check) {
  const base=catalog[categoryOf(c.key)]?.[c.key]??"Checklist item";
  return [base,c.facility?.facilityName,c.facilityId?c.scope.slice(c.facilityId.length+1):c.scope].filter(Boolean).join(" · ");
}
