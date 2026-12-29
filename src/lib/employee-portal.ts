// Shared labels and strict, side-effect-free validation for the employee portal.
export const supportCategories=["Assignments","Credentials and skills","Timekeeping","Pay and benefits","Technical support","Other"] as const;
export const expenseCategories=["Travel","Parking","Lodging","Licensure and credentials","Other"] as const;
export const documentKinds={PAY_STATEMENT:"Pay statement",TAX_FORM:"Tax form",CONTRACT:"Assignment agreement",OFFER:"Conditional offer",FORM:"Employee form"} as const;
export const statusLabels:Record<string,string>={SUBMITTED:"Submitted",REVIEW:"Under review",APPROVED:"Approved",DECLINED:"Declined",PAID:"Payment recorded",RESOLVED:"Resolved"};
export const workTypes=["Any","Registry / per diem","Travel"] as const;
export const preferredShifts=["Any","Days","Evenings","Nights","Variable"] as const;
export function nextStatuses(kind:string,status:string):string[]{
  if(kind==="SUPPORT")return status==="SUBMITTED"?["REVIEW","RESOLVED"]:status==="REVIEW"?["RESOLVED"]:status==="RESOLVED"?["REVIEW"]:[];
  if(kind==="REIMBURSEMENT")return status==="SUBMITTED"||status==="REVIEW"?["REVIEW","APPROVED","DECLINED"].filter(s=>s!==status):status==="APPROVED"?["PAID","REVIEW"]:status==="DECLINED"?["REVIEW"]:[];
  return [];
}
export function dateFromInput(value:string){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
  const d=new Date(value+"T00:00:00.000Z");
  return Number.isFinite(+d)&&d.toISOString().slice(0,10)===value&&d.getUTCFullYear()>=1900?d:null;
}
export function expenseCents(value:string){
  if(!/^\d{1,6}(\.\d{1,2})?$/.test(value))return null;
  const n=Math.round(Number(value)*100);
  return n>0&&n<=10000000?n:null;
}
export function usd(cents:number){return new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(cents/100);}
export const documentSelect={id:true,kind:true,title:true,documentDate:true,publishedAt:true} as const;
export const requestSelect={id:true,kind:true,category:true,subject:true,details:true,amountCents:true,expenseDate:true,assignmentId:true,receiptMime:true,status:true,reviewNote:true,createdAt:true,updatedAt:true} as const;

export function rnSelfAssessment(code:string){return ["RN","PACU","PREOP","ICU","TELE","MEDSURG","ED","OR","GI","ASC"].includes(code)||code.startsWith("RN_");}
