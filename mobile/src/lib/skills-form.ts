import type {Assessment,SupplementalField} from './api';

export type Category={title:string;questions:{label:string;index:number}[];supplemental:SupplementalField[]};
export function questionnaireCategories(record:Assessment):Category[]{
  const groups=new Map<string,Category>();
  const group=(title:string)=>{
    let category=groups.get(title);
    if(!category){category={title,questions:[],supplemental:[]};groups.set(title,category);}
    return category;
  };
  for(const title of record.questionnaire?.categoryOrder??[])group(title);
  let index=0;
  for(const section of record.sections){
    for(const label of section.items)group(section.title).questions.push({label,index:index++});
  }
  for(const field of record.questionnaire?.supplementalFields??[])group(field.group).supplemental.push(field);
  return [...groups.values()].filter(g=>g.questions.length||g.supplemental.length);
}
export function startingCategory(categories:Category[],ratings:number[]){
  const first=categories.findIndex(c=>c.questions.some(q=>ratings[q.index]<0));
  return first<0?0:first;
}
export function normalizeDetails(details:Record<string,string>){
  return Object.fromEntries(Object.entries(details).map(([k,v])=>[k,v.trim()]).filter(([,v])=>v!==''));
}
export function detailError(fields:SupplementalField[],details:Record<string,string>){
  for(const f of fields){
    const v=(details[f.key]??'').trim();
    if(!v)continue;
    if(v.length>160)return f.label+': use 160 characters or fewer.';
    if(f.kind==='years'&&(!/^\d{1,2}(?:\.\d{1,2})?$/.test(v)||Number(v)>80))return f.label+': enter years from 0 to 80 (up to two decimal places).';
    if(f.kind==='yesno'&&v!=='yes'&&v!=='no')return f.label+': choose Yes or No.';
  }
  return '';
}
