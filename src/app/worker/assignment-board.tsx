"use client";

import { useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { useSearchParams } from "next/navigation";
import { RefreshBoard } from "@/components/refresh-board";
import { decideOffer, respond } from "../agency-actions";

export type Listing = {
  id: string; role: string; unit: string; travel: boolean; contractShift:boolean; facility: string; city: string; state: string;
  date: string; hours: string; duration: string; status: string; reason: string;
  offer:string|null; activity: boolean; matched: boolean; available: boolean;
};

const tabs = [
  { id: "travel", name: "Travel jobs", empty: "No travel jobs available right now." },
  { id: "registry", name: "Registry shifts", empty: "No registry shifts available right now." },
  { id: "activity", name: "My activity", empty: "No upcoming assignments yet. Share your availability so Stat Workforce can match you to a shift." },
] as const;
const group = (job: Listing) => job.activity ? "activity" : job.travel ? "travel" : "registry";

export function AssignmentBoard({ listings,defaultTab,activeIds }: { listings: Listing[];activeIds:string[];defaultTab?:"activity"|"travel"|"registry" }) {
  const params = useSearchParams();
  const linked = params.get("job");
  const notice = params.get("notice");
  const target = listings.find(job => job.id === linked);
  const counts = tabs.map(t => listings.filter(job => group(job) === t.id).length);
  const tab = tabs.find(t => t.id === (target ? group(target) : params.get("tab")??defaultTab)) ??
    (listings.some(job=>job.matched) ? tabs[2] : tabs.find((_, i) => counts[i]) ?? tabs[2]);
  const jobs = listings.filter(job => group(job) === tab.id);
  if (target) jobs.unshift(...jobs.splice(jobs.indexOf(target), 1));

  function select(index: number) {
    const id = tabs[index].id;
    const url = new URL(window.location.href);
    url.searchParams.set("tab", id);
    url.searchParams.delete("job");
    url.searchParams.delete("notice");
    url.hash = "";
    window.history.replaceState(null, "", url.toString());
    document.getElementById("tab-" + id)?.focus({ preventScroll: true });
  }

  return <section aria-label="Assignment board" className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
    <div role="tablist" aria-label="Assignments" className="grid grid-cols-3 border-b border-slate-200">
      {tabs.map(({ id, name }, i) => <button key={id} id={"tab-" + id} type="button" role="tab"
        aria-selected={tab.id === id} aria-controls={"panel-" + id} aria-label={name}
        tabIndex={tab.id === id ? 0 : -1} onClick={() => select(i)} onKeyDown={e => {
          const next = { ArrowRight: (i + 1) % 3, ArrowLeft: (i + 2) % 3, Home: 0, End: 2 }[e.key];
          if (next !== undefined) { e.preventDefault(); select(next); }
        }}
        className="group flex min-h-16 flex-col items-center justify-center gap-1 border-b-[3px] border-transparent px-0.5 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 focus-visible:outline-offset-[-4px] aria-selected:border-[#8b1020] aria-selected:bg-[#fbf5f5] aria-selected:text-[#8b1020] sm:min-h-14 sm:flex-row sm:gap-2 sm:text-sm">
        {name}<span className="min-w-6 rounded-full bg-slate-100 px-1.5 py-0.5 text-xs tabular-nums group-aria-selected:bg-[#8b1020] group-aria-selected:text-white">{counts[i]}</span>
      </button>)}
    </div>
    {notice && <p role="status" className="bg-teal-50 px-4 py-3 text-sm font-medium text-teal-950">{notice}</p>}
    {linked&&!target&&activeIds.includes(linked)&&<p role="status" className="bg-teal-50 p-4">This assignment has started. <a className="underline" href={"/worker/timecards?shift="+encodeURIComponent(linked)}>View timecard</a></p>}
    {linked && !target && !activeIds.includes(linked) && <p role="status" className="bg-amber-50 px-4 py-3 text-sm text-amber-950">That opening is no longer available. For confirmed work, check the time clock above or <a className="underline" href={"/worker/timecards?shift="+encodeURIComponent(linked)}>open the shift timecard</a>.</p>}
    {tabs.map(t => <div key={t.id} id={"panel-" + t.id} role="tabpanel" aria-labelledby={"tab-" + t.id} hidden={t.id !== tab.id}>
      {t.id === tab.id && <JobList jobs={jobs} empty={t.empty} linked={target?.id} />}
    </div>)}
  </section>;
}

function JobList({ jobs, empty, linked }: { jobs: Listing[]; empty: string; linked?: string }) {
  const [search, setSearch] = useState("");
  const [state,setState]=useState("");
  const [specialty,setSpecialty]=useState("");
  const states=[...new Set(jobs.map(j=>j.state).filter(Boolean))].sort(),roles=[...new Set(jobs.map(j=>j.role))].sort();
  const query = search.trim().toLowerCase();
  const filtered = jobs.filter(job => (!state||job.state===state)&&(!specialty||job.role===specialty)&&[job.role, job.unit, job.facility, job.city,job.state, job.date, job.hours]
    .join(" ").toLowerCase().includes(query));
  const viewport = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ up: false, down: false });

  useEffect(() => {
    const el = viewport.current;
    if (!el) return;
    function measure() {
      if (!el) return;
      const up = el.scrollTop > 1, down = el.scrollHeight - el.scrollTop - el.clientHeight > 1;
      setEdges(old => old.up === up && old.down === down ? old : { up, down });
    }
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    if (el.firstElementChild) observer.observe(el.firstElementChild);
    el.addEventListener("scroll", measure);
    return () => { observer.disconnect(); el.removeEventListener("scroll", measure); };
  }, [jobs.length]);

  function move(up: boolean) {
    const el = viewport.current;
    if (!el) return;
    const positions = Array.from(el.querySelectorAll("article"), a => a.offsetTop);
    const offset = up ? positions.reverse().find(y => y < el.scrollTop - 2) : positions.find(y => y > el.scrollTop + 2);
    const step = Math.max(1, el.clientHeight - 32);
    const top = up ? Math.max(offset ?? 0, el.scrollTop - step) : Math.min(offset ?? el.scrollHeight, el.scrollTop + step);
    el.scrollTo({ top, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }

  return <>
    <div className="flex items-center gap-2 px-3 pt-3 sm:px-5 sm:pt-4 [&>button]:shrink-0">
      {jobs.length > 0 ? <label className="relative min-w-0 grow">
        <svg aria-hidden="true" className="absolute left-3 top-3 text-slate-500" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>
        </svg>
        <input type="search" aria-label="Search assignments" value={search} onChange={e => {
          setSearch(e.target.value);
          viewport.current?.scrollTo(0, 0);
        }} placeholder="Hospital, city, specialty" className="h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-2 text-sm"/>
      </label> : <div className="grow"/>}
      <RefreshBoard/>
    </div>
    {jobs.length>0&&<div className="grid grid-cols-2 gap-2 px-3 pt-3 sm:px-5"><label className="text-xs font-semibold text-slate-600">Location<select aria-label="Job state" className="mt-1 w-full rounded-lg border border-slate-200 p-2 text-sm" value={state} onChange={e=>setState(e.target.value)}><option value="">All states</option>{states.map(v=><option key={v}>{v}</option>)}</select></label><label className="text-xs font-semibold text-slate-600">Specialty<select aria-label="Job specialty" className="mt-1 w-full rounded-lg border border-slate-200 p-2 text-sm" value={specialty} onChange={e=>setSpecialty(e.target.value)}><option value="">All specialties</option>{roles.map(v=><option key={v}>{v}</option>)}</select></label></div>}
    {jobs.length > 0 && <div className="flex min-h-12 items-center justify-between gap-1 px-3 py-1 sm:px-5">
      <p className="text-xs font-semibold text-slate-500" role="status">{filtered.length} {filtered.length === 1 ? "listing" : "listings"} · {linked && filtered[0]?.id === linked ? "Emailed opening shown first" : "Earliest first"}</p>
      {(edges.up || edges.down) && <div className="flex gap-2">
        {[true, false].map(up => <button key={String(up)} type="button" aria-controls="job-list"
          aria-label={up ? "Scroll assignments up" : "Scroll assignments down"} disabled={up ? !edges.up : !edges.down}
          className="grid size-10 place-items-center rounded-xl border border-teal-200 text-teal-900 hover:bg-teal-50 disabled:cursor-default disabled:opacity-35"
          onClick={() => move(up)}>
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d={up ? "m5 16 7-7 7 7" : "m5 8 7 7 7-7"}/>
          </svg>
        </button>)}
      </div>}
    </div>}
    <div ref={viewport} id="job-list" role="region" aria-label="Assignment listings" tabIndex={edges.up || edges.down ? 0 : -1}
      className="relative max-h-[clamp(17rem,55svh,31rem)] overflow-y-auto px-3 focus-visible:outline-offset-[-3px] sm:px-5">
      <div className="space-y-3 pb-3">
        {filtered.map(job => <JobCard key={job.id} job={job} featured={job.id === linked} />)}
        {!filtered.length && <div className="rounded-xl bg-slate-50 px-4 py-8 text-center">
          <p className="text-sm font-semibold">{query||state||specialty ? "No matching assignments." : empty}</p>
          {(query||state||specialty) && <button type="button" className="mt-2 p-2 text-sm font-bold text-teal-800 underline" onClick={() => {setSearch("");setState("");setSpecialty("");}}>Clear search</button>}
        </div>}
      </div>
    </div>
    {jobs.length > 0 && <p className="border-t border-slate-100 bg-slate-50 px-4 py-3 text-xs leading-5 text-slate-600">Report only for confirmed shifts. For travel, confirm the full schedule and pay package separately.</p>}
  </>;
}

function JobCard({ job, featured }: { job: Listing; featured: boolean }) {
  return <article className={"rounded-xl border p-3 [overflow-wrap:anywhere] sm:p-4 " + (featured ? "border-teal-600 bg-teal-50/50" : "border-slate-200")}>
    <div className="flex flex-wrap items-center justify-between gap-1.5">
      <h3 className="text-lg font-bold leading-6 tracking-tight">{job.role}{" "}
        <span className="ml-1 text-sm font-medium tracking-normal text-slate-600">{job.unit}</span>
      </h3>
      <span className="rounded-full bg-teal-50 px-2.5 py-1 text-xs font-bold text-teal-900">{job.status}</span>
    </div>
    <p className="mt-1 text-sm text-slate-600">{job.facility}{job.city && " · " + job.city}</p>
    <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
      <div className="text-sm leading-5 tabular-nums">
        <p className="font-semibold">{job.contractShift?"Travel shift · ":job.travel ? "Starts " : job.activity ? "Registry · " : ""}{job.date}</p>
        <p className="text-slate-700">{job.travel && "First shift · "}{job.hours}</p>
        {job.duration && <p className="mt-1 font-semibold text-teal-800">{job.duration}</p>}
        {job.available && <p className="mt-1 font-semibold text-teal-800">Fits your availability</p>}
      </div>
      {!job.travel&&!job.activity&&!job.reason&&<p className="w-full text-xs text-slate-600">Volunteer if you can work these hours. Stat Workforce may confirm you directly. Wait for confirmation before reporting.</p>}
      {job.offer && <form action={decideOffer} className="w-full border-t border-slate-200 pt-3">
        <input type="hidden" name="id" value={job.id}/>
        <input type="hidden" name="offer" value={job.offer}/>
        <OfferButtons privateShift={job.contractShift}/>
      </form>}
      {!job.matched && (job.activity || !job.reason ? <form action={respond} className="max-sm:w-full">
        <input type="hidden" name="id" value={job.id}/>
        {job.activity && <input type="hidden" name="withdraw" value="yes"/>}
        <RespondButton activity={job.activity} travel={job.travel}/>
      </form> : <p className="text-xs text-slate-600">{job.reason}</p>)}
    </div>
  </article>;
}

function RespondButton({ activity, travel }: { activity: boolean; travel: boolean }) {
  const { pending } = useFormStatus();
  return <button disabled={pending} className={"min-h-11 w-full rounded-xl px-4 py-2 text-sm font-semibold disabled:opacity-50 " +
    (activity ? "border border-slate-300 text-slate-700 hover:bg-slate-50" : "bg-[#8b1020] text-white hover:bg-red-900")}>
    {pending ? "Saving…" : activity ? "Withdraw response" : travel ? "Submit interest" : "Volunteer for this shift"}
  </button>;
}

function OfferButtons({privateShift}:{privateShift:boolean}){
  const {pending}=useFormStatus();
  const [declining,setDeclining]=useState(false);
  return <fieldset disabled={pending} className="grid grid-cols-2 gap-2 text-sm font-semibold disabled:opacity-60">
    {declining && <p className="col-span-2">{privateShift?"Decline only this date? Your other travel shifts will stay scheduled.":"Declining releases this offer to another nurse."}</p>}
    {declining ? <button type="button" onClick={()=>setDeclining(false)} className="min-h-11 rounded-xl border">Go back</button> :
      <button name="decision" value="accept" className="min-h-11 rounded-xl bg-teal-800 text-white">Accept offer</button>}
    {declining ? <button key="confirm" name="decision" value="decline" className="min-h-11 rounded-xl bg-red-900 text-white">Confirm decline</button> :
      <button key="decline" type="button" onClick={()=>setDeclining(true)} className="min-h-11 rounded-xl border border-slate-300">Decline</button>}
  </fieldset>;
}
