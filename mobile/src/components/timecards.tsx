import {useState} from "react";
import {View} from "react-native";
import {recordTime,type Timecard} from "@/lib/api";
import {Card,Tag,Txt,Btn,Message,palette} from "./employee-ui";

export function Timecards({cards,reload}:{cards:Timecard[];reload?:()=>Promise<void>}){
  const [saving,setSaving]=useState(false),[error,fail]=useState(""),[history,setHistory]=useState(false);
  const past=(c:Timecard)=>["Completed","No punches"].includes(c.state);
  const ended=cards.filter(past);
  async function tap(c:Timecard,kind:string){
    if(!reload||saving)return;
    setSaving(true);fail("");
    try{await recordTime(c.requestId,kind,c.punches.length+1);}
    catch(e){fail(e instanceof Error?e.message:"Check the timecard before retrying.");}
    finally{await reload();setSaving(false);}
  }
  function render(c:Timecard){
    return <Card key={c.requestId+c.workerId}>
      <Tag text={c.state} tone={c.state==="No punches"?"warn":"good"}/>
      {!reload?<Txt bold size={18}>{c.name}</Txt>:null}
      <Txt bold>{c.facility} · {c.unit}</Txt><Txt muted>{c.when}</Txt>
      {c.punches.map((p,i)=><View key={i} style={{borderTopWidth:1,borderColor:palette.line,paddingTop:7}}>
        <Txt bold>{p.label}</Txt><Txt muted>{p.time}</Txt></View>)}
      {reload?c.actions.map(a=><Btn key={a.kind} title={a.label} secondary={a.kind==="OUT"} disabled={saving} onPress={()=>void tap(c,a.kind)}/>):null}
    </Card>;
  }
  return <>
    <Txt muted size={13}>Original times are recorded by the server in Pacific time. Contact the agency about missed or incorrect punches.</Txt>
    {error?<Message text={error}/>:null}
    {!cards.some(c=>!past(c))?<Txt muted>No active shifts.</Txt>:null}
    {cards.filter(c=>!past(c)).map(render)}
    <Btn secondary title={history?"Hide history":"Completed shifts & history ("+ended.length+")"} onPress={()=>setHistory(!history)}/>
    {history?ended.length?ended.map(render):<Txt muted>No past shifts.</Txt>:null}
  </>;
}
