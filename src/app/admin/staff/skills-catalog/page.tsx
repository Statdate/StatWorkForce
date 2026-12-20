import Link from "next/link";
import {requireAgencyAdmin} from "@/lib/dal";
import {specialties,latestRevision,sections,detailFields,ratingOptions} from "@/lib/skills";
import {AgencyShell} from "../../agency-shell";
import {card,button,input,subtle} from "../../../portal-ui";

export default async function SkillsCatalog({searchParams}:{searchParams:Promise<{code?:string}>}){
  const admin=await requireAgencyAdmin();
  const requested=(await searchParams).code;
  const code=requested&&Object.hasOwn(specialties,requested)?requested:"ICU";
  const revision=latestRevision(code);
  const rated=sections(code,revision),supplemental=detailFields(code,revision);
  const categories=[...new Set([...rated.map(s=>s.title),...supplemental.map(f=>f.group)])];
  const count=rated.reduce((n,s)=>n+s.items.length,0);
  return <AgencyShell name={admin.firstName} current="/admin/staff">
    <Link className={subtle} href="/admin/staff">← Agency staff</Link>
    <h1 className="my-4 text-2xl font-bold">Specialty skills catalog</h1>
    <p className="mb-4 text-sm text-slate-600">Preview the latest checklist for each specialty before assigning it. These are self-assessments, not verified clinical credentials.</p>
    <form className={card+" mb-4 flex flex-wrap items-end gap-3"}>
      <label className="min-w-0 grow text-sm font-semibold">Specialty
        <select name="code" defaultValue={code} className={input}>
          {Object.entries(specialties).sort((a,b)=>a[1].localeCompare(b[1])).map(([value,title])=><option key={value} value={value}>{title}</option>)}
        </select>
      </label>
      <button className={button}>View checklist</button>
    </form>
    <section className={card+" space-y-3"}>
      <h2 className="text-xl font-bold">{specialties[code]}</h2>
      <p className="text-sm text-slate-600">Revision {revision} · {categories.length} categories · {count} rated competencies · {supplemental.length} supplemental fields</p>
      <p className="text-xs">{ratingOptions(code,revision).map(o=>o.value+" · "+o.label).join(" | ")}</p>
      {categories.map(category=>{
        const questions=rated.find(s=>s.title===category)?.items??[];
        const fields=supplemental.filter(f=>f.group===category);
        return <details key={category} className="rounded-lg border border-slate-200 p-3">
          <summary className="cursor-pointer font-semibold">{category} <span className="text-sm font-normal text-slate-500">· {questions.length+fields.length} items</span></summary>
          <ul className="mt-2 space-y-1 text-sm">
            {questions.map((label,i)=><li key={"r"+i} className="border-b border-slate-100 py-1">{label}</li>)}
            {fields.map(f=><li key={f.key} className="flex flex-wrap justify-between gap-2 border-b border-slate-100 py-1">{f.label}<span className="text-xs text-slate-500">{f.kind==="years"?"Years of experience":f.kind==="yesno"?"Yes / No":"Text"} · Optional</span></li>)}
          </ul>
        </details>;
      })}
    </section>
  </AgencyShell>;
}
