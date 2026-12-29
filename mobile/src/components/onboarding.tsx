import {useCallback,useRef,useState} from "react";
import {View} from "react-native";
import {router} from "expo-router";
import {applications,reviewApplication,type Applicant,onboarding,type OnboardingView} from "@/lib/api";
import {Btn,Card,Field,Message,Tag,Txt,useSync} from "./employee-ui";

type Step=OnboardingView["stages"][number];
function Review({step,busy,save}:{step:Step;busy:boolean;save:(action:string,due?:string)=>void}){
  const [date,edit]=useState(step.due);
  const [pending,confirm]=useState("");
  return <View style={{gap:8}}>
    <Txt muted>{step.owner}{step.due&&!step.done?" · Due "+step.due:""}</Txt>
    <Txt>{step.info}</Txt>
    {step.actions.map(a=>pending===a.id?<View key={a.id} style={{gap:6}}>
      <Btn disabled={busy} title={"Confirm · "+a.label} onPress={()=>{confirm("");save(a.id);}}/>
      <Btn secondary title="Cancel" onPress={()=>confirm("")}/>
    </View>:<Btn key={a.id} disabled={busy} secondary title={a.label} onPress={()=>confirm(a.id)}/>)}
    {step.dateAllowed?<><Field label="Deadline · YYYY-MM-DD" placeholder="Clear to remove" value={date} onChangeText={edit}/>
      <Btn title="Save date" secondary disabled={busy||date===step.due} onPress={()=>save("date",date)}/></>:null}
  </View>;
}
function Steps({worker,order,choose}:{worker:string;order:string;choose:(id:string)=>void}){
  const [data,set]=useState<OnboardingView|null>(null);
  const [error,report]=useState("");
  const [expanded,expand]=useState("");
  const [picker,pick]=useState(false);
  const [recent,history]=useState(false);
  const [busy,lock]=useState(false);
  const seq=useRef(0),saving=useRef(false);
  const sync=useCallback(async(command?:object)=>{
    if(saving.current)return;
    const ticket=++seq.current;
    if(command){saving.current=true;lock(true);}
    try{
      const result=await onboarding(worker,order,command);
      if(ticket===seq.current){set(result);report("");}
    }catch(e){if(ticket===seq.current){set(null);report(e instanceof Error?e.message:"Unable to sync.");}}
    finally{if(command){saving.current=false;lock(false);}}
  },[worker,order]);
  const load=useCallback(()=>sync(),[sync]);
  useSync(load);
  if(!data)return <><Message text={error||"Loading onboarding…"}/>{error?<><Btn title="Retry" onPress={()=>void load()}/>{order?<Btn secondary title="General onboarding" onPress={()=>choose("")}/>:null}</>:null}</>;
  const next=data.stages.find(s=>!s.done);
  return <View style={{gap:9}}>
    <Tag text={data.stages.filter(s=>s.done).length+" of "+data.stages.length+" complete"} tone={data.eligible?"good":"warn"}/>
    <Txt bold>{next?"Next · "+next.title:"Eligible for this assignment. Booking is separate."}</Txt>
    <Btn secondary disabled={busy} title={data.orders.find(o=>o.id===order)?.label||"General onboarding · Select assignment"} onPress={()=>pick(!picker)}/>
    {picker?<><Btn secondary title="General onboarding" onPress={()=>{pick(false);choose("");}}/>
      {data.orders.map(o=><Btn key={o.id} secondary title={o.label} onPress={()=>{pick(false);choose(o.id);}}/>)}</>:null}
    {data.stages.map((s,i)=><View key={s.key} style={{gap:6}}>
      <Btn secondary title={(i+1)+". "+s.title+" · "+s.state+(s.due&&!s.done?" · "+s.due:"")} onPress={()=>expand(expanded===s.key?"":s.key)}/>
      {expanded===s.key?<Review key={data.version} step={s} busy={busy} save={(action,due)=>void sync({step:s.key,action,due,version:data.version})}/>:null}
    </View>)}
    {!worker?<><Btn secondary title="Open credentials" onPress={()=>router.push("/(app)/credentials")}/>
      <Btn secondary title="Open skills" onPress={()=>router.push("/(app)/skills")}/>
      <Btn secondary title="Open documents" onPress={()=>router.setParams({portal:"Documents",record:""})}/></>:null}
    <Btn secondary title="Recent activity" onPress={()=>history(!recent)}/>
    {recent?data.history.map((e,i)=><Txt muted key={i}>{new Date(e.at).toLocaleString()} · {e.by} · {e.step} · {e.action}</Txt>):null}
    <Btn secondary title="Refresh onboarding" disabled={busy} onPress={()=>void load()}/>
  </View>;
}
export function Onboarding({worker=""}:{worker?:string}){
  const [open,toggle]=useState(false);
  const [order,choose]=useState("");
  return <Card><Btn secondary title={open?"Close onboarding":"Onboarding · Steps and deadlines"} onPress={()=>toggle(!open)}/>
    {open?<Steps key={worker+":"+order} worker={worker} order={order} choose={choose}/>:null}</Card>;
}

export function Applications(){
  const [items,set]=useState<Applicant[]>([]);
  const [open,toggle]=useState(false);
  const [message,report]=useState("");
  const [busy,lock]=useState(false);
  const [choice,select]=useState<{id:string;action:"invite"|"decline"}>();
  const load=useCallback(async()=>{
    try{set((await applications()).applications);}
    catch{set([]);report("Could not refresh applications.");}
  },[]);
  useSync(load);
  async function submit(){
    if(!choice||busy)return;
    lock(true);
    try{report((await reviewApplication(choice.id,choice.action)).message);}
    catch(e){report(e instanceof Error?e.message:"Check status before retrying.");}
    finally{select(undefined);await load();lock(false);}
  }
  return <View style={{gap:8}}>
    <Btn secondary title={"Pending applications · "+items.length} onPress={()=>{toggle(!open);void load();}}/>
    {message?<Message text={message}/>:null}
    {open?items.map(a=><Card key={a.id}>
      <Txt bold>{a.firstName} {a.lastName} · {a.nurseType}</Txt>
      <Txt>{a.email}</Txt><Txt muted>{[a.specialty,...a.additionalSpecialties].join(" / ")} · {a.preference}</Txt>
      {choice?.id===a.id?<><Btn disabled={busy} title={choice.action==="invite"?"Confirm identity and email invitation":"Confirm decline"} onPress={()=>void submit()}/>
        <Btn secondary disabled={busy} title="Cancel" onPress={()=>select(undefined)}/></>:
        <><Btn disabled={busy} title="Approve and invite" onPress={()=>select({id:a.id,action:"invite"})}/>
        <Btn secondary disabled={busy} title="Decline" onPress={()=>select({id:a.id,action:"decline"})}/></>}
    </Card>):null}
  </View>;
}
