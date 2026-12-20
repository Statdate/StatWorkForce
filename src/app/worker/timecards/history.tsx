import {added,stamp} from "@/lib/time-sheet";
import type {LatePunch} from "@/generated/prisma/client";
import {SaveForm} from "../../save-form";
import {reviewLate} from "./actions";

export const labels:Record<string,string>={IN:"Clock in",OUT:"Clock out",MEAL_START:"Lunch out",MEAL_END:"Lunch in"};
export function History({items,admin=false}:{items:LatePunch[];admin?:boolean}){
  return items.map(item=><div className="my-2 rounded-lg bg-slate-50 p-3 text-sm break-words" key={item.id}>
    <strong>{item.approved===null?"Pending review":item.approved?"Approved":"Declined"} · {stamp(item.submittedAt)}</strong>
    {added(item).map(p=><p key={p.kind}>{labels[p.kind]} · {stamp(p.recordedAt)}</p>)}
    <p className="my-1">{item.reason}</p>
    {item.reviewedAt&&<p>Reviewed {stamp(item.reviewedAt)}</p>}
    {admin&&item.approved===null&&<div className="mt-2 flex flex-wrap gap-2">
      {[true,false].map(yes=><SaveForm key={String(yes)} action={reviewLate.bind(null,item.id,yes)} className="">
        <button className={"rounded-lg px-3 py-2 font-semibold "+(yes?"bg-teal-800 text-white":"border border-red-200 text-red-900")}>{yes?"Approve late punches":"Decline"}</button>
      </SaveForm>)}
    </div>}
  </div>);
}
