import {after} from "next/server";
import {revalidatePath} from "next/cache";
import {redirect} from "next/navigation";
import {contracts,scheduleContract} from "@/lib/data/contracts";
import {requireAgencyAdmin} from "@/lib/dal";
import {dispatchShiftNotices} from "@/lib/staff-mail";
import {processEmployeePushes} from "@/lib/employee-push";
import {AgencyShell} from "../agency-shell";
import {Times,Intro,button,input,card} from "../../portal-ui";

async function schedule(form:FormData){
  "use server";
  await requireAgencyAdmin();
  const result=await scheduleContract(Object.fromEntries(form));
  if(result.message)after(async()=>{await Promise.allSettled([dispatchShiftNotices(),processEmployeePushes()]);});
  revalidatePath("/admin/contracts");
  redirect("/admin/contracts?notice="+encodeURIComponent(result.error||result.message||""));
}

export default async function Contracts({searchParams}:{searchParams:Promise<{notice?:string}>}){
  const owner=await requireAgencyAdmin();
  const items=await contracts();
  return <AgencyShell current="/admin/contracts" name={owner.firstName}>
    <Intro title="Travel schedules" subtitle="The first shift is included. Add each additional date or repeat a shift weekly. Times are Pacific." notice={(await searchParams).notice}/>
    {!items.length&&<p>No accepted travel contracts in the scheduling window.</p>}
    <div className="grid gap-4">{items.map(c=><section key={c.id+c.worker} className={card}>
      <h2 className="font-bold">{c.name} · {c.facility} · {c.unit}</h2>
      <p>{c.start} – {c.last} · {c.hours} hours/week</p>
      <p>First shift · {c.first}</p>
      {c.dates.map(d=><p key={d.id}>{d.when} · {d.status}</p>)}
      <details className="mt-3"><summary className="font-semibold text-teal-900">Add contract shifts</summary>
        <form action={schedule} className="mt-3 grid max-w-xl grid-cols-2 gap-3 text-sm">
          <input type="hidden" name="id" value={c.id}/><input type="hidden" name="worker" value={c.worker}/>
          <Times/>
          <label className="col-span-2">Weekly occurrences including this date<input name="count" className={input} type="number" defaultValue={1} required min={1} max={c.weeks}/></label>
          <button className={button+" col-span-2"}>Send private shift offers</button>
        </form>
      </details>
    </section>)}</div>
  </AgencyShell>;
}
