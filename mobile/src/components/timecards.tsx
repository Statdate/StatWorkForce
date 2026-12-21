import {useState} from "react";
import {View} from "react-native";
import {recordTime,workspace,type Timecard} from "@/lib/api";
import {Card,Tag,Txt,Btn,Message,Field,palette} from "./employee-ui";
import {ExpirationCalendar,expirationLabel} from "./expiration-calendar";
import {buildCorrectionRequest,correctionEntryLabel,correctionKeys,correctionLabels,pendingCorrection as pending,timecardTotal as total,type CorrectionEntries} from "@/lib/timecard-corrections";

function CorrectionForm({card,send,busy}:{card:Timecard;send:(body:object)=>Promise<boolean>;busy:boolean}){
  const [open,toggle]=useState(false),[reason,explain]=useState("");
  const [entries,set]=useState<CorrectionEntries>({});
  const body=buildCorrectionRequest(card,entries,reason);
  if(!open)return <Btn title="Correct or add punches" secondary disabled={busy} onPress={()=>toggle(true)}/>;
  return <>
    <Txt bold>Correct or add punches · Pacific time</Txt>
    <Txt muted size={13}>Correct clock in, clock out, or both. Leave unchanged fields unselected. Only add lunch times that were missed; enter both sides for a completely missing lunch. Use the next date for punches after midnight.</Txt>
    <Txt muted size={13}>Your original punches stay on file. Totals change only after administrator approval.</Txt>
    {correctionKeys.map(k=>{
      const entry=entries[k];
      const label=correctionLabels[k];
      return <View key={k} style={{gap:5}}>
        <Btn title={entry?"Remove proposed "+label.toLowerCase():correctionEntryLabel(card,k)} secondary disabled={busy} onPress={()=>set({...entries,[k]:entry?undefined:{date:"",time:""}})}/>
        {entry?<><ExpirationCalendar label={label+" date"} value={entry.date} onChange={date=>set({...entries,[k]:{...entry,date}})}/>
          <Field label={label+" · 24-hour time"} placeholder="13:45" maxLength={5} editable={!busy} value={entry.time} onChangeText={time=>set({...entries,[k]:{...entry,time}})}/></>:null}
      </View>;
    })}
    <Field label="Reason for correction" placeholder="Explain what happened. Do not include patient information." multiline maxLength={600} editable={!busy} value={reason} onChangeText={explain}/>
    <Btn title="Submit for review" disabled={busy||!body}
      onPress={async()=>{
        if(body&&await send(body)){toggle(false);explain("");set({});}
      }}/>
    <Btn secondary title="Cancel" disabled={busy} onPress={()=>{toggle(false);explain("");set({});}}/>
  </>;
}
type Reload=()=>Promise<void>;
function ShiftCard({c,reload,reviewReload}:{c:Timecard;reload?:Reload;reviewReload?:Reload}){
  const [open,toggle]=useState(false),[busy,set]=useState(false),[msg,tell]=useState("");
  async function run(fn:()=>Promise<unknown>){
    if(busy)return false;
    set(true);tell("");
    try{await fn();return true;}
    catch(e){tell(e instanceof Error?e.message:"Check your timecard before retrying.");return false;}
    finally{await (reload??reviewReload)?.();set(false);}
  }
  const send=(body:object)=>run(()=>workspace(body));
  const expanded=open||!!pending(c)||!!(reload&&c.actions.length);
  return <Card>
    <Tag text={pending(c)?"Correction pending review":c.state} tone={pending(c)||c.state==="No punches"?"warn":"good"}/>
    {!reload?<Txt bold>{c.name}</Txt>:null}
    <Txt bold>{c.facility} · {c.unit}</Txt><Txt muted size={13}>{c.when}</Txt>
    {c.ms!=null?<Txt bold>{total([c])} worked</Txt>:null}
    {!pending(c)&&!(reload&&c.actions.length)?<Btn secondary title={open?"Hide details":"View timecard"} onPress={()=>toggle(!open)}/>:null}
    {expanded?<>{c.punches.map((p,i)=><View key={i} style={{borderTopWidth:1,borderColor:palette.line,paddingTop:6}}>
      <Txt bold>{p.label}{p.late?" · Approved correction":""}</Txt><Txt muted>{p.time}</Txt>
      {p.originalTime?<Txt muted size={13}>Original: {p.originalTime}</Txt>:null}
    </View>)}
    {reload?c.actions.map(a=><Btn key={a.kind} title={a.label} secondary={a.kind==="OUT"} disabled={busy}
      onPress={()=>void run(()=>recordTime(c.requestId,a.kind,c.punches.length+1))}/>):null}
    {c.corrections?.map(r=><View key={r.id} style={{gap:6}}>
      <Txt bold>Correction · {r.approved===null?"Pending review":r.approved?"Approved":"Declined"}</Txt>
      <Txt muted>{r.submitted}</Txt><Txt>{r.reason}</Txt>
      {r.times.map(t=><Txt key={t}>{t}</Txt>)}
      {reviewReload&&r.approved===null?<><Btn title="Approve correction" disabled={busy} onPress={()=>void send({action:"reviewLate",id:r.id,approve:true})}/>
        <Btn secondary title="Decline correction" disabled={busy} onPress={()=>void send({action:"reviewLate",id:r.id,approve:false})}/></>:null}
    </View>)}
    {reload&&!pending(c)&&c.corrections?<CorrectionForm card={c} send={send} busy={busy}/>:null}</>:null}
    {msg?<Message text={msg}/>:null}
  </Card>;
}
export function Timecards({cards,reload,reviewReload}:{cards:Timecard[];reload?:Reload;reviewReload?:Reload}){
  const [history,setHistory]=useState(false),[week,choose]=useState("");
  const weeks=Array.from(new Set(cards.map(c=>c.week??"").filter(Boolean))).sort().reverse();
  const past=(c:Timecard)=>["Completed","No punches"].includes(c.state)&&!pending(c);
  const ended=cards.filter(past),show=cards.filter(c=>!past(c)).sort((a,b)=>Number(pending(b))-Number(pending(a)));
  const selected=weeks.includes(week)?week:weeks[0];
  const render=(c:Timecard)=><ShiftCard key={c.requestId+":"+c.workerId} c={c} reload={reload} reviewReload={reviewReload}/>;
  return <>
    <Txt muted size={13}>Pacific time · Totals use completed shifts less recorded lunches. Only approved corrections affect totals. Original punches stay on file.</Txt>
    {!show.length?<Txt muted>No active shifts or pending reviews.</Txt>:show.map(render)}
    <Btn secondary title={history?"Hide history":"Completed shifts & history ("+ended.length+")"} onPress={()=>setHistory(!history)}/>
    {history?<>{weeks.map(w=><Btn key={w} secondary={selected!==w} title={"Week of "+expirationLabel(w)+" · "+total(cards.filter(c=>c.week===w))} onPress={()=>choose(w)}/>)}
      {ended.filter(c=>!c.week||c.week===selected).map(render)}
      {!ended.length?<Txt>No past shifts.</Txt>:null}</>:null}
  </>;
}
