import {tones,type Tone} from "@/lib/credential-tracker";

export function CredentialBadges({tone,label,verified}:{tone:Tone;label:string;verified?:boolean}){
  const style=" rounded-lg px-2.5 py-1 text-xs font-semibold";
  const expiring=verified && tone==="yellow";
  return <span className="inline-flex flex-wrap items-center gap-1.5">
    {expiring&&<span className={tones.green+style}>Verified</span>}
    <span className={tones[tone]+style}>{expiring?label.replace(/^Due/,"Expires"):label}</span>
  </span>;
}
