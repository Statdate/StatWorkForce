import Image from "next/image";
import Link from "next/link";
import logo from "@/app/(staffing)/stat-workforce-stacked-logo.png";
import {DashboardShell} from "@/components/dashboard-shell";
import {staffUser} from "@/lib/agency";
import {addDays,localDate,clock} from "@/lib/shift-time";
import {duration,keys,fields,stamp} from "@/lib/time-sheet";
import {sheetRows} from "@/lib/data/agency-clock";
import {StaffNav,button,card,small,subtle,input} from "../../portal-ui";
import {SaveForm} from "../../save-form";
import {History,labels} from "./history";
import {submitLate} from "./actions";
import {Print} from "./print";
import styles from "./sheet.module.css";

type Row=Awaited<ReturnType<typeof sheetRows>>[number];
function ShiftRow({row}:{row:Row}){
  const date=localDate(row.scheduled);
  return <tr>
    <td data-name="Date">{date.slice(5).replace("-","/")}</td>
    {["IN","MEAL_START","MEAL_END","OUT"].map(kind=>{
      const items=row.events.filter(p=>p.kind===kind);
      return <td key={kind} data-name={labels[kind]}>{items.length?items.map((p,i)=>{
        const offset=(Date.parse(localDate(p.recordedAt))-Date.parse(date))/86400000;
        return <div key={i}>{clock(p.recordedAt)}{offset>0?" +"+offset:offset<0?" "+offset:""}{p.late?"*":""}</div>;
      }):"—"}</td>;
    })}
    <td data-name="Missed meal?" className="print:table-cell hidden">□ Yes □ No</td>
    <td data-name="Hours" className="font-bold">{row.ms===null?row.card.state:duration(row.ms)}</td>
    <td data-name="OT and notes" className="hidden print:table-cell"></td>
    <td data-name="Manager signature" className="hidden print:table-cell"></td>
  </tr>;
}

export default async function Timecards({searchParams}:{searchParams:Promise<{shift?:string}>}){
  const user=await staffUser();
  const rows=await sheetRows(user.id);
  const {shift}=await searchParams;
  const groups=new Map<string,Row[]>();
  for(const r of rows.toSorted((a,b)=>+b.scheduled- +a.scheduled)){
    const key=JSON.stringify([r.week,r.clientId,r.card.unit]);
    const group=groups.get(key)??[];
    group.unshift(r);
    groups.set(key,group);
  }
  const sheets=[...groups.values()];
  const current=shift?sheets.find(g=>g.some(r=>r.card.requestId===shift)):sheets[0];
  const first=current?.[0];
  return <DashboardShell roleLabel="Agency staff" userName={user.firstName} nav={<StaffNav active="timecards"/>}>
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2 print:hidden">
      <h1 className="text-2xl font-bold">My timecards</h1>
      {first&&<Print/>}
    </div>
    <div className="grid gap-4 lg:grid-cols-[15rem_minmax(0,1fr)] print:block">
      <nav aria-label="Weekly timecards" className="max-h-52 space-y-2 overflow-auto lg:max-h-[72vh] print:hidden">
        {sheets.map(g=><Link key={g[0].card.requestId} href={"/worker/timecards?shift="+g[0].card.requestId}
          aria-current={g===current?"page":undefined} className="block rounded-xl border border-slate-200 bg-white p-3 text-sm aria-[current=page]:border-teal-700 aria-[current=page]:bg-teal-50">
          <strong>{g[0].week} – {addDays(g[0].week,6)}</strong><br/>{g[0].card.facility} · {g[0].card.unit}
        </Link>)}
      </nav>
      {!first||!current?<p className={card}>{rows.length?"Timecard unavailable. Select a week.":"Your timecards will appear when a confirmed shift starts."}</p>:
      <div className="min-w-0 space-y-4">
        <article className={card+" "+styles.sheet}>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#8b1020] pb-3">
            <Image src={logo} alt="Stat Workforce" unoptimized className="w-28"/>
            <div><h2 className="text-xl font-bold">Weekly timesheet</h2>
              <p className={small}>{first.week} – {addDays(first.week,6)}</p></div>
          </div>
          <dl className="my-4 grid gap-3 text-sm sm:grid-cols-3 print:grid-cols-3">
            {Object.entries({Employee:first.card.name,Hospital:first.card.facility,Unit:first.card.unit}).map(([k,v])=>
              <div key={k}><dt className="text-xs uppercase tracking-wide text-slate-500">{k}</dt><dd className="font-bold">{v}</dd></div>)}
          </dl>
          <table><thead><tr>{["Date","Clock in","Lunch out","Lunch in","Clock out","Missed meal?","Hours","Notes / OT reason","Manager signature"].map((h,i)=>
            <th key={h} className={[5,7,8].includes(i)?"hidden print:table-cell":""}>{h}</th>)}</tr></thead>
            <tbody>{current.map(row=><ShiftRow key={row.card.requestId} row={row}/>)}</tbody>
          </table>
          <div className="my-3 flex flex-wrap justify-end gap-4 text-sm">
            <strong>Total hours · {duration(current.reduce((sum,r)=>sum+(r.ms??0),0))}</strong>
            <span className="hidden print:inline">OT hours __________</span>
          </div>
          <p className="text-xs leading-5 text-slate-600">Pacific time · +1 means next day · * Approved correction. Totals use exact punches on completed shifts less recorded lunches (HH:MM:SS).</p>
          <div className="hidden print:block">
            <p>Mark missed meals and record interrupted meals, overtime hours and reasons above. Manager signature required per shift. No patient information.</p>
            <h3 className="mt-5 font-bold">Employee certification</h3>
            <p>I confirm that I recorded all hours worked, including overtime, and accurately reported my meal breaks.</p>
            <div className="my-7 flex justify-between gap-3"><span>{first.card.name}</span><span>Signature ________________________</span><span>Date __________</span><span>Time ________</span></div>
            <p>Stat Workforce LLC · support@statworkforce.com · (661) 235-3941</p>
          </div>
        </article>
        <section className={card+" space-y-3 print:hidden"}>
          <h2 className="font-bold">Punch details and corrections</h2>
          <p className={small}>Open a shift to correct clock times or add missing punches. Only approved entries affect totals.</p>
          {current.map(({card:c,events,corrections})=><details key={c.requestId} className="border-t border-slate-200 pt-3">
            <summary className="cursor-pointer text-sm font-semibold text-teal-900">{c.when} · {c.state}{corrections.some(x=>x.approved===null)?" · Pending review":""}</summary>
            {events.map((p,i)=><p className={small} key={i}>{labels[p.kind]} · {stamp(p.recordedAt)}{p.late?" · Approved correction":""}{p.originalTime&&" · Original "+stamp(p.originalTime)}</p>)}
            <History items={corrections}/>
            {!corrections.some(x=>x.approved===null)&&<SaveForm action={submitLate.bind(null,c.requestId)} className="mt-4 space-y-3 text-sm">
              <legend className="font-bold">Correct or add punches</legend>
              <p>Enter the corrected clock in or clock out, or both. Leave unchanged fields blank. Only enter lunch times if missing. Use Pacific time and the next date after midnight.</p>
              <div className="grid gap-3 sm:grid-cols-2">{keys.map(k=>
                <label className="min-w-0" key={k}>{labels[fields[k]]}<input className={input} type="datetime-local" name={k}/></label>)}</div>
              <label className="block">Reason for correction<textarea className={input} name="reason" required maxLength={600} placeholder="Explain what happened. Leave out patient information."/></label>
              <button className={button}>Submit for review</button>
            </SaveForm>}
          </details>)}
          <Link className={subtle+" inline-block"} href="/worker">Back to assignments</Link>
        </section>
      </div>}
    </div>
  </DashboardShell>;
}
