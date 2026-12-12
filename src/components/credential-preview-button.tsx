"use client";
import { useRef, useState } from "react";

export function CredentialPreviewButton({credentialId, fileMimeType, fileName}: {
  credentialId: string; fileMimeType: string; fileName: string;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  const [preview, show] = useState(false);
  const [failed, warn] = useState(false);
  const url = "/api/credentials/" + encodeURIComponent(credentialId) + "/file";
  const style = "inline-flex min-h-10 cursor-pointer items-center text-sm font-semibold text-teal-800 underline underline-offset-4";
  // PDFs open in a separate tab because the document endpoint denies framing.
  if (!["image/png","image/jpeg","image/webp"].includes(fileMimeType)) {
    return <a href={url} target="_blank" rel="noreferrer" className={style} download={fileMimeType !== "application/pdf"}>
      {fileMimeType==="application/pdf"?"Open PDF":"Download file"}</a>;
  }
  return <>
    <button type="button" className={style} onClick={()=>{warn(false);show(true);modal.current?.showModal();}}>Preview</button>
    <dialog ref={modal} aria-label="Document preview" onClose={()=>show(false)}
      className="fixed inset-0 m-auto max-h-[90dvh] w-[92vw] max-w-3xl rounded-xl bg-white p-4 shadow-xl backdrop:bg-slate-950/50">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm">
        <b className="break-all">{fileName}</b>
        <a href={url} download={fileName} className={style}>Download</a>
        <button type="button" className="cursor-pointer rounded-lg bg-slate-100 px-4 py-3" onClick={()=>modal.current?.close()}>Close</button>
      </div>
      {failed ? <p role="alert">Preview unavailable. Try downloading this document.</p> : preview && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} onError={()=>warn(true)} className="mx-auto max-h-[70dvh] object-contain" alt={fileName}/>
      )}
    </dialog>
  </>;
}
