import {pacuDetailFields,readPacuDetails,pacuDetailValue} from "@/lib/skills";

export function PacuDetailsSummary({details}:{details:unknown}){
  const values=readPacuDetails(details);
  const fields=pacuDetailFields.filter(f=>values[f.key]!==undefined);
  if(!fields.length)return <p className="text-sm text-slate-600">No supplemental PACU information was provided.</p>;
  return <div className="space-y-2 text-sm">
    {[...new Set(fields.map(f=>f.group))].map(group=><section key={group}>
      <h4 className="font-semibold">{group}</h4>
      <dl className="grid gap-x-6 sm:grid-cols-2">
        {fields.filter(f=>f.group===group).map(f=><div key={f.key} className="flex justify-between gap-2 border-b border-slate-200 py-1"><dt>{f.label}</dt><dd className="min-w-0 break-words text-right font-medium">{pacuDetailValue(f.kind,values[f.key])}</dd></div>)}
      </dl>
    </section>)}
  </div>;
}
