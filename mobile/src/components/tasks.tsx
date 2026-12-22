import {useState} from "react";
import {router} from "expo-router";
import {View,Pressable} from "react-native";
import {workspace,type Worker,type Task} from "@/lib/api";
import {ExpirationCalendar,expirationLabel} from "./expiration-calendar";
import {Btn,Txt,Card,Tag,Message,palette} from "./employee-ui";

function Due({date,today}:{date:string;today:string}){
  return date?<Tag tone={date<today?"bad":date===today?"warn":"neutral"}
    text={(date<today?"Overdue":date===today?"Due today":"Due")+" · "+expirationLabel(date)}/>:null;
}
export function MyTasks({tasks,today,expanded=false}:{tasks:Task[];today:string;expanded?:boolean}){
  const [open,set]=useState(expanded);
  if(!tasks.length)return null;
  const urgent=tasks.filter(t=>t.due&&t.due<=today).length;
  return <Card>
    <Btn secondary={!urgent} title={(open?"Hide tasks":"My tasks")+" ("+tasks.length+")"+(urgent?" · "+urgent+" due now":"")} onPress={()=>set(!open)}/>
    {(open?tasks:tasks.filter(t=>t.due).slice(0,1)).map(t=>
      <Pressable key={t.id} disabled={!t.href} accessibilityRole={t.href?"button":"text"}
        onPress={()=>router.navigate(t.href.includes("skills")?"/(app)/skills":"/(app)/credentials")}
        style={{gap:4,paddingVertical:7}}>
        <Txt muted size={12}>{t.group}</Txt><Txt bold>{t.name}{t.href?" ›":""}</Txt><Due date={t.due} today={today}/>
      </Pressable>)}
  </Card>;
}
export function WorkerTasks({worker,today,load}:{worker:Worker;today:string;load:()=>Promise<void>}){
  const [open,set]=useState(false),[date,pick]=useState(""),[selected,select]=useState<Task[]>([]);
  const [saving,busy]=useState(false),[message,tell]=useState("");
  const tasks=worker.tasks??[];
  async function save(action:string,due:string|null){
    busy(true);tell("");
    try{
      const result=await workspace(action==="onboarding"?{action,worker:worker.id}:
        {action,worker:worker.id,due,items:selected.map(({id,due})=>({id,due}))});
      tell(result.message);pick("");
    }catch(e){tell(e instanceof Error?e.message:"Refresh and try again.");}
    finally{select([]);await load();busy(false);}
  }
  return <>
    <Btn secondary title={(open?"Hide":"Manage")+" onboarding & deadlines ("+tasks.length+")"} onPress={()=>set(!open)}/>
    {open?<View style={{gap:8}}>
      <Btn secondary title="Add missing onboarding requirements" disabled={saving} onPress={()=>void save("onboarding",null)}/>
      {message?<Message text={message}/>:null}
      {tasks.length?<><ExpirationCalendar value={date} onChange={pick} label="Due date"/>
        <Btn title={"Set date for "+selected.length+" selected"} disabled={!selected.length||!date||saving} onPress={()=>void save("deadlines",date)}/>
        <Btn title="Clear selected deadlines" secondary disabled={saving||!selected.some(t=>t.due)} onPress={()=>void save("deadlines",null)}/>
        <Btn secondary title={selected.length?"Deselect all":"Select all"} onPress={()=>select(selected.length?[]:tasks)}/>
        {tasks.map(t=>{
          const checked=selected.some(v=>v.id===t.id);
          return <Pressable key={t.id} accessibilityRole="checkbox" accessibilityState={{checked}} disabled={saving}
            onPress={()=>select(checked?selected.filter(v=>v.id!==t.id):[...selected,t])}
            style={{paddingVertical:10,gap:4,borderTopWidth:1,borderColor:palette.line}}>
            <Txt muted size={12}>{t.group}</Txt><Txt bold={checked}>{checked?"☑ ":"☐ "}{t.name}</Txt><Due date={t.due} today={today}/>
          </Pressable>;
        })}</>:<Txt muted>No open checklist items.</Txt>}
    </View>:null}
  </>;
}
