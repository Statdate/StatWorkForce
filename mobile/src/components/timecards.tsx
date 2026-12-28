import {historyWeeks} from "@/lib/work-queue";
import {useRef,useState} from "react";
import {View} from "react-native";
import {recordTime,workspace,type Timecard} from "@/lib/api";
import {Card,Tag,Txt,Btn,Message,Field,palette} from "./employee-ui";
import {ExpirationCalendar,expirationLabel} from "./expiration-calendar";

const labels={clockIn:"Clock in",mealStart:"Lunch out",mealEnd:"Lunch in",clockOut:"Clock out"};
type Key=keyof typeof labels;
const keys=Object.keys(labels) as Key[];
const pending=(c:Timecard)=>c.corrections?.some(p=>p.approved===null);
const total=(cards:Timecard[])=>{
  const seconds=Math.floor(cards.reduce((sum,c)=>sum+(c.ms??0),0)/1000);
  return Math.floor(seconds/3600)+"h "+Math.floor(seconds/60)%60+"m "+seconds%60+"s";
};
function Missing({card,send,busy}:{card:Timecard;send:(body:object)=>Promise<boolean>;busy:boolean}){
  const [open,toggle]=useState(false),[reason,explain]=useState("");
  const [entries,set]=useState<Partial<Record<Key,{date:string;time:string}>>>({});
  const active=keys.filter(k=>entries[k]);
  if(!open)return <Btn title="Request a time correction" secondary onPress={()=>toggle(true)}/>;
  return <>
    <Txt bold>Correct clock in, clock out or both. Only add missing lunch punches. Use Pacific time and the next date after midnight.</Txt>
    {keys.map(k=>{
      const entry=entries[k];
      return <View key={k} style={{gap:5}}>
        <Btn title={(entry?"Undo ":(k==="clockIn"||k==="clockOut")?"Set ":"Add ")+labels[k]} secondary onPress={()=>set({...entries,[k]:entry?undefined:{date:"",time:""}})}/>
        {entry?<><ExpirationCalendar label={labels[k]+" date"} value={entry.date} onChange={date=>set({...entries,[k]:{...entry,date}})}/>
          <Field label={labels[k]+" · 24-hour time"} placeholder="13:45" maxLength={5} value={entry.time} onChangeText={time=>set({...entries,[k]:{...entry,time}})}/></>:null}
      </View>;
    })}
    <Field label="Reason for correction" multiline maxLength={600} value={reason} onChangeText={explain}/>
    <Btn title="Submit for review" disabled={busy||!reason.trim()||!active.length||active.some(k=>!entries[k]?.date||!/^([01]\d|2[0-3]):[0-5]\d$/.test(entries[k]!.time))}
      onPress={async()=>{
        const times=Object.fromEntries(active.map(k=>[k,entries[k]!.date+"T"+entries[k]!.time]));
        if(await send({action:"late",requestId:card.requestId,reason,...times})){toggle(false);explain("");set({});}
      }}/>
    <Btn secondary title="Cancel" onPress={()=>toggle(false)}/>
  </>;
}
type Reload=()=>Promise<void>;
function ShiftCard({c,reload,reviewReload,initiallyOpen=false}:{c:Timecard;initiallyOpen?:boolean;reload?:Reload;reviewReload?:Reload}){
  const [open,toggle]=useState(initiallyOpen),[busy,set]=useState(false),[msg,tell]=useState("");
  const [verified,verify]=useState("");
  const submitting=useRef(false);
  async function run(fn:()=>Promise<unknown>){
    if(busy||submitting.current)return false;
    submitting.current=true;
    set(true);tell("");
    try{await fn();return true;}
    catch(e){tell(e instanceof Error?e.message:"Check your timecard before retrying.");return false;}
    finally{try{await (reload??reviewReload)?.();}finally{submitting.current=false;set(false);}}
  }
  const send=(body:object)=>run(()=>workspace(body));
  const expanded=open||!!pending(c)||!!(reload&&c.actions.length);
  return <Card>
    <Tag text={pending(c)?"Correction pending":c.state} tone={pending(c)||c.state==="No punches"?"warn":"good"}/>
    {!reload?<Txt bold>{c.name}</Txt>:null}
    <Txt bold>{c.facility} · {c.unit}</Txt><Txt muted size={13}>{c.when}</Txt>
    {c.ms!=null?<Txt bold>{total([c])} worked</Txt>:null}
    {!pending(c)&&!(reload&&c.actions.length)?<Btn secondary title={open?"Hide details":"View timecard"} onPress={()=>toggle(!open)}/>:null}
    {expanded?<>{c.punches.map((p,i)=><View key={i} style={{borderTopWidth:1,borderColor:palette.line,paddingTop:6}}>
      <Txt bold>{p.label}{p.late?" · Approved correction":""}</Txt><Txt muted>{p.time}</Txt>{p.originalTime?<Txt muted size={13}>Original · {p.originalTime}</Txt>:null}
    </View>)}
    {reload?c.actions.map(a=><Btn key={a.kind} title={a.label} secondary={a.kind==="OUT"} disabled={busy}
      onPress={()=>void run(()=>recordTime(c.requestId,a.kind,c.punches.length+1))}/>):null}
    {c.corrections?.map(r=><View key={r.id} style={{gap:6}}>
      <Txt bold>Correction · {r.approved===null?"Pending":r.approved?"Approved":"Declined"}</Txt>
      <Txt muted>{r.submitted}</Txt><Txt>{r.reason}</Txt>
      {r.times.map(t=><Txt key={t}>{t}</Txt>)}
      {r.warning?<Message text={r.warning}/>:null}
      {reviewReload&&r.approved===null?<>{r.warning?<Btn title={verified===r.id?"Dates and hours checked · Undo":"I checked dates and hours with the employee"} secondary onPress={()=>verify(verified===r.id?"":r.id)}/>:null}
        <Btn title="Approve late punches" disabled={busy||!!r.warning&&verified!==r.id} onPress={()=>void send({action:"reviewLate",id:r.id,approve:true,...(r.warning?{verified:verified===r.id}:{})})}/>
        <Btn secondary title="Decline late punches" disabled={busy} onPress={()=>void send({action:"reviewLate",id:r.id,approve:false})}/></>:null}
    </View>)}
    {reload&&!pending(c)&&c.corrections?<Missing card={c} send={send} busy={busy}/>:null}</>:null}
    {msg?<Message text={msg}/>:null}
  </Card>;
}
export function Timecards({cards,reload,reviewReload,focusId}:{cards:Timecard[];focusId?:string;reload?:Reload;reviewReload?:Reload}){
  const [history,setHistory]=useState(false),[week,choose]=useState("");

  const past=(c:Timecard)=>["Completed","No punches"].includes(c.state)&&!pending(c);
  const ended=cards.filter(past),show=cards.filter(c=>!past(c)).sort((a,b)=>Number(pending(b))-Number(pending(a)));
  const weeks=historyWeeks(ended);
  const selected=weeks.includes(week)?week:weeks[0];
  const render=(c:Timecard)=><ShiftCard key={c.requestId+":"+c.workerId} c={c} reload={reload} reviewReload={reviewReload}/>;
  const focused=focusId?cards.filter(c=>c.requestId===focusId):[];
  if(focused.length)return <>{focused.map(c=><ShiftCard initiallyOpen key={c.requestId+":"+c.workerId} c={c} reload={reload} reviewReload={reviewReload}/>)}</>;
  return <>
    {focusId?<Txt>This shift is unavailable. Showing all timecards.</Txt>:null}
    <Txt muted size={13}>Pacific time · Totals include completed shifts and approved corrections. Original punches stay on file.</Txt>
    {!show.length?<Txt muted>No active shifts or pending reviews.</Txt>:show.map(render)}
    <Btn secondary title={history?"Hide history":"Completed shifts & history ("+ended.length+")"} onPress={()=>setHistory(!history)}/>
    {history?<>{weeks.map(w=><Btn key={w} secondary={selected!==w} title={"Week of "+expirationLabel(w)+" · "+total(cards.filter(c=>c.week===w))} onPress={()=>choose(w)}/>)}
      {ended.filter(c=>!c.week||c.week===selected).map(render)}
      {!ended.length?<Txt>No past shifts.</Txt>:null}</>:null}
  </>;
}
