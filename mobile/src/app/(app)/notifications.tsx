import {router} from "expo-router";
import {Pressable} from "react-native";
import type {EmployeeData} from "@/lib/api";
import { Screen,Heading,Card,Txt,Empty,Loading,useEmployee,Message } from '@/components/employee-ui';
function open(n:EmployeeData["notifications"][number]){
  const text=n.type+" "+n.title;
  const section=n.section;
  if(section==="credentials"||n.credentialId)
    return router.navigate({pathname:"/(app)/credentials",params:{document:n.credentialId||"checklist",alert:n.id}});
  if(section==="skills"||(!section&&/skill|competenc|assessment/i.test(text)))return router.navigate("/(app)/skills");
  if(section==="profile"||(!section&&/profile|phone|password/i.test(text)))return router.navigate("/(app)/settings");
  if(!section&&/credential|renew|license|checklist|screening/i.test(text))
    return router.navigate({pathname:"/(app)/credentials",params:{document:"checklist",alert:n.id}});
  const destination=section||(/employee document/i.test(text)?"documents":/help request|expense request/i.test(text)?"requests":/timecard|punch/i.test(text)?"clock":n.requestId?"job":"home");
  router.navigate({pathname:"/(app)",params:{
    job:destination==="job"?n.requestId||"":"",
    portal:destination==="documents"?"Documents":destination==="requests"?"Requests":"",
    record:n.record||n.requestId||"",screenFromAlert:destination,noticeId:n.id
  }});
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
