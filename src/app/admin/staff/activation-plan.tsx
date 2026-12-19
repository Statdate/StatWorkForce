"use client";
import {useActionState} from "react";
import {saveActivationPlan} from "../../enrollment";

type Options={labels:Record<string,string>;plan?:string[];defaults?:string[]};
export function PlanOptions({labels,plan=["AUTO"],defaults=[]}:Options){
  const automatic=plan.includes("AUTO");
  return <div className="w-full rounded-xl bg-slate-50 p-3 text-sm font-normal">
    <p className="font-semibold">Checklists at activation</p>
    <p className="my-1 text-xs leading-5 text-slate-600">Automatic assigns General RN and matching specialties to RNs. Perioperative includes PreOp, OR and PACU. Other has no specialty checklist.</p>
    <label className="block py-2"><input name="skillMode" type="radio" value="auto" defaultChecked={automatic}/> Automatic</label>
    <div className="group">
      <label className="block py-2"><input name="skillMode" type="radio" value="custom" defaultChecked={!automatic}/> Choose checklists</label>
      <div className="hidden group-has-[input[value=custom]:checked]:block">
        <p className="mb-2 text-xs text-slate-600">Select only the ones to add. Leave all unchecked to skip automatic assignments.</p>
        <div className="grid gap-1 sm:grid-cols-2">
          {Object.entries(labels).map(([code,label])=><label key={code} className="flex items-center gap-2 rounded-lg bg-white p-2">
            <input type="checkbox" name="skillCode" value={code} defaultChecked={(automatic?defaults:plan).includes(code)}/>{label}
          </label>)}
        </div>
      </div>
    </div>
  </div>;
}

export function PlanEditor({id,plan,labels,defaults}:{id:string;plan:string[];labels:Record<string,string>;defaults:string[]}){
  const [message,submit,busy]=useActionState(saveActivationPlan.bind(null,id,plan),"");
  const automatic=plan.includes("AUTO");
  const names=(automatic?defaults:plan).map(code=>labels[code]);
  return <details className="my-3 rounded-xl border border-teal-100 p-3 text-sm">
    <summary className="cursor-pointer font-semibold text-teal-900">Activation checklists · {automatic?"Automatic":"Custom"} · {names.length}</summary>
    <p className="py-2 text-slate-600">Scheduled to add {names.join(", ")||"no checklists"}. Existing assignments stay in place.</p>
    <form action={submit}>
      <PlanOptions key={plan.join(",")} labels={labels} plan={plan} defaults={defaults}/>
      <button disabled={busy} className="mt-2 rounded-lg bg-teal-900 px-4 py-2 font-semibold text-white">Save checklist settings</button>
      <span className="ml-2" role="status">{message}</span>
    </form>
  </details>;
}
