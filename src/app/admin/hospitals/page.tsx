import {IntakeButton} from "../../hospital-intake/send";
import { catalog,categories } from "@/lib/check-catalog";
import { choices } from "@/lib/credential-tracker";
import { FacilityRow } from "./facility-row";
import { SaveForm } from "../../save-form";
import type { AgencyHospital } from "@/generated/prisma/client";
import Link from "next/link";
import { AccessForm } from "../access-form";
import { shift } from "@/lib/agency";
import type { Metadata } from "next";
import { requireAgencyAdmin } from "@/lib/dal";
import { prisma } from "@/lib/prisma";
import { AgencyShell } from "../agency-shell";
import { archiveAgencyHospital, createAgencyHospital, updateAgencyHospital } from "./actions";

export const metadata: Metadata = { title: "Hospital CRM | Stat Workforce" };

const input = "mt-1 min-h-10 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900";
const label = "block text-sm font-medium text-slate-700";
const statusOptions = [
  ["PROSPECT", "Prospect"], ["INQUIRY_RECEIVED", "Inquiry received"], ["CONTACTED", "Contacted"],
  ["FOLLOW_UP_REQUIRED", "Follow-up required"], ["VENDOR_ONBOARDING", "Vendor onboarding"],
  ["CONTRACT_PENDING", "Contract pending"], ["APPROVED", "Approved"], ["ACTIVE_CLIENT", "Active client"],
  ["INACTIVE", "Inactive"],
] as const;
const statusLabels = Object.fromEntries(statusOptions) as Record<(typeof statusOptions)[number][0], string>;

const resultMessages: Record<string, string> = {
  created: "Hospital record added.", updated: "Hospital record updated.", archived: "Hospital record archived.",
  outstanding: "Resolve upcoming staffing requests before deactivating this hospital.",
  invalid: "Check the highlighted fields and try again.", "not-found": "That hospital record is no longer available.",
};

function dateValue(value: Date | null) {
  return value ? value.toISOString().slice(0, 10) : "";
}

type Lead = {name:string;email:string;details:string|null;message:string};
function HospitalFields({hospital,lead,intake}: {hospital?:Partial<AgencyHospital>;lead?:Lead|null;intake?:string}) {
  return <SaveForm action={createAgencyHospital} className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {intake&&<input type="hidden" name="intake" value={intake}/>}
            {hospital?.id && <><input type="hidden" name="record" value={hospital.id} /><input type="hidden" name="version" value={hospital.updatedAt?.toISOString()} /></>}
            <label className={label}>Facility name<input className={input} name="facilityName" defaultValue={hospital?.facilityName ?? ""} required maxLength={160} /></label>
            <label className={label}>Health system<input className={input} name="healthSystem" defaultValue={hospital?.healthSystem ?? ""} maxLength={160} /></label>
            <label className={label}>Website<input className={input} name="website" defaultValue={hospital?.website ?? ""} type="url" pattern="https?://.+" placeholder="https://" /></label>
            <label className={label}>Address<input className={input} name="address" defaultValue={hospital?.address ?? ""} maxLength={240} /></label>
            <label className={label}>City<input className={input} name="city" defaultValue={hospital?.city ?? ""} maxLength={100} /></label>
            <label className={label}>State<input className={input} name="state" defaultValue={hospital?.state ?? "CA"} maxLength={2} required /></label>
            <label className={label}>Primary contact<input className={input} name="primaryContactName" defaultValue={hospital?.primaryContactName ?? lead?.name ?? ""} maxLength={120} /></label>
            <label className={label}>Contact title<input className={input} name="primaryContactTitle" defaultValue={hospital?.primaryContactTitle ?? ""} maxLength={120} /></label>
            <label className={label}>Contact email<input className={input} name="primaryContactEmail" defaultValue={hospital?.primaryContactEmail ?? lead?.email ?? ""} type="email" maxLength={254} /></label>
            <label className={label}>Contact phone<input className={input} name="primaryContactPhone" defaultValue={hospital?.primaryContactPhone ?? ""} type="tel" maxLength={40} /></label>
            <label className={label}>Staffing contact<input className={input} name="staffingContactName" defaultValue={hospital?.staffingContactName ?? ""} maxLength={120} /></label>
            <label className={label}>Staffing email<input className={input} name="staffingContactEmail" defaultValue={hospital?.staffingContactEmail ?? ""} type="email" maxLength={254} /></label>
            <label className={label}>Staffing phone<input className={input} name="staffingContactPhone" defaultValue={hospital?.staffingContactPhone ?? ""} type="tel" maxLength={40} /></label>
            <label className={label}>Procurement contact<input className={input} name="procurementContactName" defaultValue={hospital?.procurementContactName ?? ""} maxLength={120} /></label>
            <label className={label}>Procurement email<input className={input} name="procurementContactEmail" defaultValue={hospital?.procurementContactEmail ?? ""} type="email" maxLength={254} /></label>
            <label className={label}>HR contact<input className={input} name="hrContactName" defaultValue={hospital?.hrContactName ?? ""} maxLength={120} /></label>
            <label className={label}>HR email<input className={input} name="hrContactEmail" defaultValue={hospital?.hrContactEmail ?? ""} type="email" maxLength={254} /></label>
            <label className={label}>Vendor management system<input className={input} name="vendorManagementSystem" defaultValue={hospital?.vendorManagementSystem ?? ""} maxLength={160} /></label>
            <label className={label}>Follow-up date<input className={input} name="followUpAt" defaultValue={dateValue(hospital?.followUpAt ?? null)} type="date" /></label>
            <details className="col-span-full rounded-xl border border-teal-200 p-4 text-sm">
              <summary className="cursor-pointer font-semibold text-teal-900">Facility clearance requirements ({hospital?.clearanceKeys?.length??0})</summary>
              <p className="my-2">Select the items this hospital requires. Apply these to each nurse in Facility-specific requirements. Assign unit and specialty checks there individually.</p>
              {catalog.map((group,i)=><fieldset key={i} className="my-3 grid gap-2 sm:grid-cols-2">
                <legend className="mb-2 font-semibold">{categories[i]}</legend>
                {[...(i===0?choices:[]),...Object.entries(group)].filter(([key])=>!["SKILLS","UNIT","CLEARANCE"].includes(key)).map(([key,name])=>
                  <label key={key}><input type="checkbox" name="clearance" value={key} defaultChecked={hospital?.clearanceKeys?.includes(key)}/> {name}</label>)}
              </fieldset>)}
            </details>
            <label className={`${label} sm:col-span-2 lg:col-span-3`}>Vendor onboarding requirements<textarea className={`${input} min-h-20`} name="vendorRequirements" defaultValue={hospital?.vendorRequirements ?? ""} maxLength={4000} /></label>
            <label className={`${label} sm:col-span-2 lg:col-span-3`}>Insurance requirements<textarea className={`${input} min-h-20`} name="insuranceRequirements" defaultValue={hospital?.insuranceRequirements ?? ""} maxLength={2000} /></label>
            <label className={`${label} sm:col-span-2 lg:col-span-3`}>Payment terms<textarea className={`${input} min-h-16`} name="paymentTerms" defaultValue={hospital?.paymentTerms ?? ""} maxLength={1000} /></label>
            <label className={`${label} sm:col-span-2 lg:col-span-3`}>Internal notes<textarea className={`${input} min-h-20`} aria-label="Internal notes" name="internalNotes" defaultValue={hospital?.internalNotes ?? (lead?[lead.details,lead.message].filter(Boolean).join("\n").slice(0,4000):"")} maxLength={4000} /></label>
            <div className="sm:col-span-2 lg:col-span-3"><button className="min-h-10 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700">{intake?"Approve & save profile":hospital ? "Save changes" : "Save hospital"}</button></div>
          </SaveForm>;
}

export default async function AgencyHospitalsPage({ searchParams }: { searchParams: Promise<{ result?: string; inquiry?:string; facility?:string; intake?:string;target?:string }> }) {
  const user = await requireAgencyAdmin();
  const [{ result, inquiry, facility,intake,target }, hospitals, examples,intakes] = await Promise.all([
    searchParams,
    prisma.agencyHospital.findMany({ where: { archivedAt: null, isDemo: false }, include: { portalHospital: { select: { users: { where:{accountType:"MANAGER",isActive:true}, select: { id:true,email:true } } } }, requests: { orderBy: { createdAt: "desc" } } }, orderBy: [{ followUpAt: "asc" }, { updatedAt: "desc" }] }),
    prisma.agencyHospital.findMany({ where: { isDemo: true }, include: { _count: { select: { requests: true } } }, orderBy: { facilityName: "asc" } }),
    prisma.hospitalIntake.findMany({select:{id:true,source:true,recipient:true,sentAt:true,expiresAt:true,submittedAt:true,reviewedAt:true,facilityId:true},orderBy:{submittedAt:"desc"}})
  ]);
  const pending=intakes.filter(i=>i.submittedAt&&!i.reviewedAt);
  const response=intake&&pending.some(i=>i.id===intake)?await prisma.hospitalIntake.findFirst({where:{id:intake,reviewedAt:null}}):null;
  const answers=(response?.answers??{}) as Record<string,string>;
  const fixed=response?.source.startsWith("crm:")?response.source.slice(4):undefined;
  const match=hospitals.find(h=>h.id===(fixed||target));
  const {needs,...submitted}=answers;
  const draft={...match,...submitted,internalNotes:[match?.internalNotes,needs&&"Staffing needs · "+needs].filter(Boolean).join("\n")};
  const lead=inquiry ? await prisma.staffingInquiry.findFirst({where:{id:inquiry,type:"HOSPITAL"},select:{name:true,email:true,details:true,message:true}}) : null;
  const existing=lead && hospitals.find(h=>h.primaryContactEmail?.toLowerCase()===lead.email.toLowerCase());
  const notice = result && resultMessages[result] ? resultMessages[result] : null;

  return (
    <AgencyShell name={user.firstName} current="/admin/hospitals">
      <div className="text-slate-900 [color-scheme:light]">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">Hospital CRM</h1>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">Select a hospital to view contacts, requests and follow-ups.</p>
          </div>
          <p className="rounded-full bg-sky-100 px-3 py-1 text-sm font-semibold text-sky-900">{hospitals.length} {hospitals.length === 1 ? "record" : "records"}</p>
        </div>

        {!!pending.length&&<section className="mt-5 rounded-xl border border-teal-200 bg-teal-50 p-4">
          <h2 className="font-bold text-teal-950">Intake forms to review ({pending.length})</h2>
          {pending.map(i=><Link className="block break-all py-1 text-sm text-teal-900 underline" key={i.id} href={"/admin/hospitals?intake="+i.id}>{i.recipient} · Review profile →</Link>)}
        </section>}
        {response&&<section key={response.id+(match?.id??"new")} className="mt-4 rounded-xl bg-white p-5">
          <h2 className="text-xl font-bold">Review hospital profile</h2>
          <p className="my-2 text-sm">Check the details from {response.recipient}. Saving does not grant portal access or approve a contract.</p>
          {!fixed&&!!hospitals.length&&<form className="flex flex-wrap items-center gap-2">
            <input type="hidden" name="intake" value={response.id}/>
            <label>Destination<select name="target" className={input} defaultValue={match?.id??""}>
              <option value="">New prospect</option>{hospitals.map(h=><option key={h.id} value={h.id}>{h.facilityName} · {h.city}</option>)}
            </select></label><button className="text-sm font-bold text-teal-900 underline">Load destination</button>
          </form>}
          {match&&<div className="mt-3 rounded-lg bg-amber-50 p-3 text-sm">
            <b>Updating {match.facilityName}</b>
            {Object.entries(submitted).map(([k,v])=>{
              const prior=match[k as keyof AgencyHospital];
              return prior&&prior!==v?<p key={k} className="break-words">{k.replace(/[A-Z]/g,c=>" "+c.toLowerCase())} · {String(prior)} → {v}</p>:null;
            })}
          </div>}
          {(fixed||target)&&!match?<p>Facility unavailable. Check the CRM before saving.</p>:<HospitalFields hospital={draft} intake={response.id}/>}
        </section>}
        {notice && <p role="status" className="mt-5 rounded-lg border border-[#c2ddd9] bg-[#edf6f5] px-4 py-3 text-sm text-[#075e58]">{notice}</p>}

        <details open={!!lead} className="mt-5 rounded-xl border border-slate-200 bg-white px-5 py-3">
          <summary className="cursor-pointer text-sm font-semibold text-[#8b1020]">Add hospital prospect</summary>
          {lead && <p className="mt-3 rounded-lg bg-teal-50 p-3 text-sm text-teal-950">{existing?"This email is already listed for "+existing.facilityName+". Check that record before adding another.":"Review the website inquiry and enter the facility name. Saving creates a prospect only."}</p>}
          {lead&&inquiry&&<IntakeButton source={"lead:"+inquiry} email={lead.email} status={intakes.find(i=>i.source==="lead:"+inquiry)}/>}
          <HospitalFields lead={lead} />
        </details>
        <section aria-label="Hospital records" className="mt-4 space-y-3">
          {hospitals.length === 0 ? <div className="rounded-xl border border-dashed border-slate-300 bg-white px-5 py-10 text-center text-sm text-slate-600">No hospital prospects yet. Add a real contact above to start the CRM.</div> : hospitals.map((hospital) => (
            <FacilityRow key={hospital.id} id={hospital.id} name={hospital.facilityName} expanded={facility===hospital.id}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-sm text-slate-600">
                  <span className="mr-2 inline-block rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-900">{statusLabels[hospital.status]}</span>
                  {[hospital.healthSystem, hospital.city, hospital.state].filter(Boolean).join(" · ")}
                </div>
                <Link href={"/admin?client="+hospital.id} className="text-sm font-semibold text-teal-800 hover:underline">Upcoming requests →</Link>
              </div>
                  {(hospital.primaryContactEmail||hospital.staffingContactEmail)?<IntakeButton source={"crm:"+hospital.id} email={hospital.primaryContactEmail||hospital.staffingContactEmail!} status={intakes.find(i=>i.source==="crm:"+hospital.id)}/>:<p className="mt-2 text-xs">Add a primary or staffing email to send an intake form.</p>}
              {hospital.website && /^https?:\/\//i.test(hospital.website) && <a href={hospital.website} target="_blank" rel="noreferrer" className="mt-1 inline-block text-sm text-[#075e58] underline">{hospital.website}</a>}
              <div className="mt-4 grid gap-4 text-sm sm:grid-cols-2 xl:grid-cols-4">
                <div><p className="font-medium text-slate-500">Primary contact</p><p className="mt-1">{hospital.primaryContactName || "—"}{hospital.primaryContactTitle ? ` · ${hospital.primaryContactTitle}` : ""}</p>{hospital.primaryContactEmail && <a className="text-[#075e58] underline" href={`mailto:${hospital.primaryContactEmail}`}>{hospital.primaryContactEmail}</a>}{hospital.primaryContactPhone && <p>{hospital.primaryContactPhone}</p>}</div>
                <div><p className="font-medium text-slate-500">Staffing contact</p><p className="mt-1">{hospital.staffingContactName || "—"}</p>{hospital.staffingContactEmail && <a className="text-[#075e58] underline" href={`mailto:${hospital.staffingContactEmail}`}>{hospital.staffingContactEmail}</a>}{hospital.staffingContactPhone && <p>{hospital.staffingContactPhone}</p>}</div>
                <div><p className="font-medium text-slate-500">Procurement</p><p className="mt-1">{hospital.procurementContactName || "—"}</p>{hospital.procurementContactEmail && <a className="text-[#075e58] underline" href={`mailto:${hospital.procurementContactEmail}`}>{hospital.procurementContactEmail}</a>}</div>
                <div><p className="font-medium text-slate-500">Follow-up</p><p className="mt-1">{hospital.followUpAt ? hospital.followUpAt.toLocaleDateString("en-US", { timeZone: "UTC", dateStyle: "medium" }) : "No date set"}</p></div>
              </div>
              <details className="my-4 rounded-xl border border-slate-200 p-4">
                <summary className="text-sm font-semibold text-teal-800">Edit hospital details & contacts</summary>
                <HospitalFields hospital={hospital} />
              </details>
              <div className="my-4 rounded-xl bg-slate-50 p-4 text-sm">
                {hospital.portalHospital ? hospital.portalHospital.users.map(u=><div className="break-all" key={u.id}>
                  {u.email?<b>Hospital login · {u.email}</b>:<><p>Login email needed. Confirm the coordinator’s address to keep their current password.</p><AccessForm kind="link" account={u.id} client={hospital.id}/></>}
                </div>) : hospital.status !== "INACTIVE" && <AccessForm kind="hospital" client={hospital.id} />}
                <details><summary className="my-2 font-semibold">Request history ({hospital.requests.length})</summary>
                {hospital.requests.map(r => <p key={r.id} className="py-1">{r.quantity} × {r.specialty} {r.nurseType} · {r.unit} · {shift(r)} · {r.closedAt ? "Cancelled" : r.weeks ? "Travel" : "Registry"}</p>)}
                </details>
              </div>
              {(hospital.vendorManagementSystem || hospital.vendorRequirements || hospital.insuranceRequirements || hospital.paymentTerms || hospital.internalNotes) && <details className="mt-4 rounded-lg bg-slate-50 p-4">
                <summary className="cursor-pointer text-sm font-semibold">Vendor requirements and internal notes</summary>
                <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
                  {hospital.vendorManagementSystem && <div><dt className="font-medium text-slate-500">Vendor system</dt><dd>{hospital.vendorManagementSystem}</dd></div>}
                  {hospital.vendorRequirements && <div><dt className="font-medium text-slate-500">Vendor requirements</dt><dd className="whitespace-pre-wrap">{hospital.vendorRequirements}</dd></div>}
                  {hospital.insuranceRequirements && <div><dt className="font-medium text-slate-500">Insurance requirements</dt><dd className="whitespace-pre-wrap">{hospital.insuranceRequirements}</dd></div>}
                  {hospital.paymentTerms && <div><dt className="font-medium text-slate-500">Payment terms</dt><dd className="whitespace-pre-wrap">{hospital.paymentTerms}</dd></div>}
                  {hospital.internalNotes && <div className="sm:col-span-2"><dt className="font-medium text-slate-500">Internal notes</dt><dd className="whitespace-pre-wrap">{hospital.internalNotes}</dd></div>}
                </dl>
              </details>}
              <div className="mt-4 flex flex-wrap items-end justify-between gap-4 border-t border-slate-100 pt-4">
                <form action={updateAgencyHospital} className="flex flex-wrap items-end gap-3">
                  <input type="hidden" name="hospitalId" value={hospital.id} />
                  <label className="text-sm font-medium text-slate-700">Status<select className="mt-1 block min-h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm" name="status" defaultValue={hospital.status}>{statusOptions.map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select></label>
                  <label className="text-sm font-medium text-slate-700">Follow-up date<input className="mt-1 block min-h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm" type="date" name="followUpAt" defaultValue={dateValue(hospital.followUpAt)} /></label>
                  <button className="min-h-10 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold hover:bg-slate-50">Update</button>
                </form>
                {!hospital.portalHospitalId && <details><summary className="text-sm font-semibold text-red-800">Archive record</summary><p className="py-2 text-sm">Remove this hospital from active records?</p><form action={archiveAgencyHospital}><input type="hidden" name="hospitalId" value={hospital.id} /><button className="min-h-10 rounded-lg px-3 py-2 text-sm font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-900">Confirm archive</button></form></details>}
              </div>
            </FacilityRow>
          ))}
        </section>
        <details className="mt-4 rounded-xl border border-slate-200 bg-white px-5 py-4">
          <summary className="text-sm font-semibold text-slate-600">Demo hospitals ({examples.length}) · Examples only, no affiliation</summary>
          <div className="my-4 space-y-2">
            {examples.map(h => (
              <FacilityRow key={h.id} id={h.id} name={h.facilityName}>
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span>{h.city} · {h._count.requests} {h._count.requests === 1 ? "request" : "requests"}</span>
                  <Link href={"/admin?mode=demo&client="+h.id} className="font-semibold text-teal-800 hover:underline">View demo requests →</Link>
                </div>
              </FacilityRow>
            ))}
          </div>
          <Link href="/admin/demo" className="text-sm font-semibold underline">View demo logins</Link>
        </details>


      </div>
    </AgencyShell>
  );
}
