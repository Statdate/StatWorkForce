import {router} from "expo-router";
import {Pressable} from "react-native";
import type {EmployeeData} from "@/lib/api";
import { Screen,Heading,Card,Txt,Empty,Loading,useEmployee,Message } from '@/components/employee-ui';
function open(n:EmployeeData["notifications"][number]){
  if(n.requestId)return router.navigate({pathname:"/(app)",params:{job:n.requestId}});
  if(/employee document|help request|expense request/i.test(n.title))return router.navigate({pathname:"/(app)",params:{job:"",portal:n.id}});
  const text=n.type+" "+n.title;
  if(n.credentialId||/credential|renew|license|document|checklist|screening/i.test(text))
    return router.navigate({pathname:"/(app)/credentials",params:{document:n.credentialId||"checklist",alert:n.id}});
  if(/skill|competenc|assessment/i.test(text))return router.navigate("/(app)/skills");
  if(/profile|phone|password/i.test(text))return router.navigate("/(app)/settings");
  return router.navigate({pathname:"/(app)",params:{job:""}});
}
export default function Alerts(){
  const {data,error,busy,load}=useEmployee(true);
  if(!data)return <Loading error={error} load={load}/>;
  return <Screen refresh={load} busy={busy}><Heading title="Alerts" subtitle="Your latest Stat Workforce updates."/>
    {error?<Message text={error}/>:null}
    {!data.notifications.length?<Empty title="You're all caught up" detail="New openings, offers and reminders will appear here."/>:null}
    {data.notifications.map(n=><Pressable accessibilityRole="button" key={n.id} onPress={()=>open(n)}><Card><Txt bold size={17}>{n.title}</Txt>{n.body?<Txt muted>{n.body}</Txt>:null}<Txt muted size={12}>{new Date(n.sentAt).toLocaleString()}</Txt><Txt bold size={13}>View details ›</Txt></Card></Pressable>)}
  </Screen>;
}
