"use client";

import { license } from "@/lib/check-catalog";
import {CredentialBadges} from "@/app/credential-badges";
import {status} from "@/lib/credential-tracker";
import { useRef, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CREDENTIAL_TYPE_OPTIONS, credentialDisplayName } from "@/lib/credential-types";
import type { CredentialType } from "@/generated/prisma/client";
import { CredentialPreviewButton } from "@/components/credential-preview-button";

type Entry = {
  id: string; reviewStatus?:string; type: CredentialType; customName: string | null; expirationDate: string;
  issuingBody: string | null; credentialNumber: string | null; fileName: string | null;
  fileMimeType: string | null; updatedAt: string; deletedAt: string | null;
};
const messages = {
  create: "Credential added.", edit: "Credential updated.", detach: "Document removed. Credential details saved.",
  delete: "Moved to Deleted. You can restore this credential below.", restore: "Credential restored.",
};
type Op = keyof typeof messages;
const primary = "inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl bg-[#91182a] px-4 py-2 text-sm font-semibold text-white hover:bg-[#74101f] disabled:cursor-wait disabled:opacity-60";
const secondary = "inline-flex min-h-10 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50";
const danger = "min-h-10 cursor-pointer rounded-lg px-2 text-sm font-semibold text-[#921629] hover:bg-red-50";
const input = "mt-1 block min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-base font-normal focus:outline-teal-700";
const fmt = (s: string) => new Date(s).toLocaleDateString("en-US",{ dateStyle: "medium", timeZone: "UTC" });
const limit = 10 * 1024 * 1024;

function DocumentPicker({ previous, required }: { required?: boolean; previous?: string | null }) {
  const picker = useRef<HTMLInputElement>(null);
  const [file, choose] = useState<File | null>(null);
  const [error, warn] = useState("");
  function select(files: FileList | null) {
    const input = picker.current;
    if (!input) return;
    const f = files?.[0];
    if (!files || !f) return;
    const problem = files?.length !== 1 ? "Choose one file at a time." : !f.size ? "This file is empty." :
      f.size > limit ? "This file exceeds 10 MB. Choose a smaller file." :
      !/\.(pdf|jpe?g|png|webp|heic|heif)$/i.test(f.name) && !/^(application\/pdf|image\/(jpeg|png|webp|heic|heif|heic-sequence|heif-sequence))$/.test(f.type) ? "Choose a supported file type." : "";
    warn(problem);
    input.setCustomValidity(problem);
    if (problem) { input.value = ""; choose(null); return; }
    if (input.files !== files) input.files = files;
    choose(f);
  }
  return <div className="space-y-2">
    <p className="text-sm font-semibold">Document {!required && <span className="font-normal text-slate-500">· Optional</span>}</p>
    {previous && <p className="text-sm break-all text-slate-600">Current file · {previous}. {file ? "Saving replaces this file." : "Leave unchanged to keep it."}</p>}
    <label className="relative flex cursor-pointer flex-col items-center gap-1 rounded-xl border-2 border-dashed border-teal-700/35 bg-teal-50/50 px-3 py-5 text-center text-sm focus-within:ring-2 focus-within:ring-teal-700 hover:bg-teal-50"
      onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();select(e.dataTransfer.files);}}>
      <input ref={picker} type="file" name="file" aria-label="Choose document" className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        accept=".pdf,.jpeg,.jpg,.png,.webp,.heic,.heif,image/heic,image/heif,image/heic-sequence,image/heif-sequence" onChange={e=>select(e.currentTarget.files)} />
      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="text-teal-800" aria-hidden="true"><path d="M12 16V3M6 9l6-6 6 6M4 15v5h16v-5" /></svg>
      <strong className="max-w-full break-all text-teal-900">{file ? file.name : previous ? "Choose a replacement file" : "Choose a file or drop it here"}</strong>
      <span className="text-xs text-slate-600">{file ? Math.ceil(file.size/1024) + " KB · Choose again to change" : "PDF, JPG, PNG, WebP or HEIC/HEIF · Up to 10 MB"}</span>
    </label>
    {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
    {(file || error) && <button type="button" className={secondary} onClick={()=>{if(picker.current){picker.current.value="";picker.current.setCustomValidity("");}choose(null);warn("");}}>Clear selection</button>}
  </div>;
}

export function CredentialDesk({ records, today, demo, missing }: { missing:string[]; records: Entry[]; today: string; demo: boolean }) {
  const router = useRouter();
  const modal = useRef<HTMLDialogElement>(null);
  const [selection, set] = useState<{ op: Op; row?: Entry; fileOnly?: boolean }>({ op: "create" });
  const [type, setType] = useState<string>("");
  const [err, report] = useState("");
  const [notice, announce] = useState("");
  const [busy, setBusy] = useState(false);
  const [refreshing, transition] = useTransition();
  const [filter, filterBy] = useState("All");
  const [attempt, reset] = useState(0);
  const { op, row, fileOnly } = selection;
  const active = records.filter(r=>!r.deletedAt);
  const deleted = records.filter(r=>r.deletedAt);
  function days(r: Entry) { return (Date.parse(r.expirationDate)-Date.parse(today))/86400000; }
  const views = { All: active, "Due soon": active.filter(r=>days(r)>=0&&days(r)<=60), Expired: active.filter(r=>days(r)<0), "Missing file": active.filter(r=>!r.fileName&&!license(r.type)), Deleted: deleted };
  const visible = views[filter as keyof typeof views];
  function open(next: Op, entry?: Entry, fileOnly=false) {
    set({op:next,row:entry,fileOnly}); setType(entry?.type ?? ""); report(""); announce(""); reset(n=>n+1);
    modal.current?.showModal();
  }
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || refreshing) return;
    const data = new FormData(e.currentTarget);
    if (fileOnly && !(data.get("file") as File)?.size) {report("Choose a file before saving.");return;}
    data.set("op",op);
    if (row) { data.set("id",row.id); data.set("version",row.updatedAt); }
    setBusy(true); report("");
    try {
      const response = await fetch("/api/credentials/manage",{method:"POST",headers:{"x-credential-form":"1"},body:data});
      if (response.status === 413) {report("Choose a file up to 10 MB.");return;}
      const result = await response.json();
      if (!response.ok || !result.ok) { report(result.error || "Unable to save. Try again.");return; }
      modal.current?.close();
      announce(messages[op]); filterBy("All");
      transition(()=>router.refresh());
    } catch { report("Couldn’t confirm the change. Check your connection and reload before retrying."); }
    finally {setBusy(false);}
  }
  const title = op === "create" ? "Add credential" : op === "delete" ? "Delete credential?" : op === "restore" ? "Restore credential?" :
    op === "detach" ? "Remove file?" : fileOnly ? (row?.fileName ? "Replace file" : "Upload file") : "Edit credential";
  return <div className="mx-auto max-w-4xl space-y-5 pb-10">
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div><h1 className="text-3xl font-bold tracking-tight">My credentials</h1>
        <p className="mt-1 text-sm text-slate-600">License uploads are optional. Use this uploader only for professional credentials.</p></div>
      <button className={primary} onClick={()=>open("create")}>+ Add credential</button>
    </div>
    {!!missing.length && <p className="rounded-xl bg-red-100 p-4 text-sm text-red-900"><b>Missing credentials</b> · {missing.join(" · ")}</p>}
    {demo && <p className="rounded-xl bg-amber-100 px-4 py-3 text-sm text-amber-950"><b>Demo only</b> · Use fictional documents.</p>}
    <div className="flex flex-wrap gap-2" aria-label="Filter credentials">
      {Object.entries(views).map(([name,items])=><button key={name} aria-pressed={filter===name} onClick={()=>filterBy(name)}
        className="min-h-10 cursor-pointer rounded-full border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 aria-pressed:border-slate-900 aria-pressed:bg-slate-900 aria-pressed:text-white">
        {name} <span className="ml-1 font-bold">{items.length}</span></button>)}
    </div>
    {notice && <p role="status" className="rounded-xl bg-teal-50 p-3 text-sm font-medium text-teal-900">{notice}</p>}
    <div aria-busy={refreshing} className="space-y-4">
      {!visible.length && <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-600">
        {filter === "All" ? "Add your first credential. You can attach a document now or later." : "No credentials in this view."}</div>}
      {visible.map(c=>{
        const left=days(c);
        return <article key={c.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3 p-5">
            <div className="min-w-0 space-y-1 break-words">
              <h2 className="text-xl font-bold tracking-tight">{credentialDisplayName(c)}</h2>
              {(c.issuingBody || c.credentialNumber) && <p className="text-sm text-slate-500">{[c.issuingBody,c.credentialNumber].filter(Boolean).join(" · ")}</p>}
              <p className="text-sm">{left<0?"Expired":"Expires"} {fmt(c.expirationDate)}</p>
            </div>
            {c.deletedAt?<span className="rounded-full bg-slate-100 px-3 py-1 text-xs">Deleted</span>:
              <CredentialBadges {...status(left,c.fileName,c.type,c.reviewStatus)} verified={c.reviewStatus==="verified"}/>}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-y border-slate-100 bg-slate-50/80 px-5 py-3 text-sm">
            <p className="min-w-0 break-all text-slate-600">{c.fileName || (license(c.type)?"No upload required":"No file attached")}</p>
            {!c.deletedAt && <div className="flex flex-wrap items-center gap-3">
              {c.fileName && c.fileMimeType && <CredentialPreviewButton credentialId={c.id} fileName={c.fileName} fileMimeType={c.fileMimeType} />}
              <button disabled={busy||refreshing} className={secondary} onClick={()=>open("edit",c,true)}>{c.fileName?"Replace file":license(c.type)?"Attach optional file":"Upload file"}</button>
            </div>}
          </div>
          <div className="flex flex-wrap items-center gap-2 px-4 py-2">
            {c.deletedAt ? <button disabled={busy||refreshing} className={secondary} onClick={()=>open("restore",c)}>Restore credential</button> : <>
              <button disabled={busy||refreshing} className={secondary} onClick={()=>open("edit",c)}>Edit or renew</button>
              {c.fileName && <button disabled={busy||refreshing} className={danger} onClick={()=>open("detach",c)}>Remove file</button>}
              <button disabled={busy||refreshing} className={danger+" ml-auto"} onClick={()=>open("delete",c)}>Delete credential</button>
            </>}
          </div>
        </article>;
      })}
    </div>
    <dialog ref={modal} aria-labelledby="credential-title" onCancel={e=>{if(busy)e.preventDefault();}}
      className="fixed inset-0 m-auto max-h-[92dvh] w-[94vw] max-w-lg rounded-2xl bg-white text-slate-900 shadow-2xl backdrop:bg-slate-950/50">
      <form key={attempt} onSubmit={save} className="space-y-4 p-5 sm:p-6">
        <h2 id="credential-title" className="text-2xl font-bold tracking-tight">{title}</h2>
        {row && <p className="break-words text-sm text-slate-600">{credentialDisplayName(row)} · {fmt(row.expirationDate)}</p>}
        {(op==="create" || op==="edit") ? <>
          <div hidden={fileOnly} className="space-y-3 text-sm font-semibold">
            <label className="block">Credential type<select name="type" className={input} value={type} onChange={e=>setType(e.target.value)} required>
              <option value="">Select a credential</option>
              {CREDENTIAL_TYPE_OPTIONS.map(([v,label])=><option key={v} value={v}>{label}</option>)}
            </select></label>
            {type==="OTHER" && <label className="block">Credential name<input name="customName" className={input} required maxLength={100} defaultValue={row?.customName ?? ""} /></label>}
            <label className="block">Expiration date<input name="expirationDate" type="date" required defaultValue={row?.expirationDate} className={input} /></label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label>Issuer (optional)<input className={input} name="issuingBody" maxLength={150} defaultValue={row?.issuingBody ?? ""} /></label>
              <label>{license(type)?"License number":"Number (optional)"}<input className={input} name="credentialNumber" required={license(type)&&!fileOnly} maxLength={100} defaultValue={row?.credentialNumber ?? ""} /></label>
            </div>
          </div>
          {license(type)&&!fileOnly?<p className="text-sm font-medium text-teal-800">No upload required. Enter your license information and expiration date.</p>:<DocumentPicker required={fileOnly} previous={row?.fileName} />}
        </> : <p className="text-sm leading-6">{op==="delete"?"This removes the credential from active lists and reminders. You can restore it and its file from Deleted.":op==="restore"?"This credential and any attached file will appear in your active list again.":"Only the attached file will be permanently removed. Your credential and expiration date will stay on file."}</p>}
        {err && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{err}</p>}
        <div className="flex flex-wrap justify-end gap-3">
          <button className={secondary} type="button" disabled={busy} onClick={()=>modal.current?.close()}>Cancel</button>
          <button className={primary} disabled={busy||refreshing}>{busy?"Saving…":op==="delete"?"Move to Deleted":op==="restore"?"Restore":op==="detach"?"Remove file":fileOnly?"Save file":op==="create"?"Save credential":"Save changes"}</button>
        </div>
      </form>
    </dialog>
  </div>;
}
