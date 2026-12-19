import { Screen,Heading,Card,Txt,Empty,Loading,useEmployee,Message } from '@/components/employee-ui';
export default function Alerts(){
  const {data,error,busy,load}=useEmployee(true);
  if(!data)return <Loading error={error} load={load}/>;
  return <Screen refresh={load} busy={busy}><Heading title="Alerts" subtitle="Your latest Stat Workforce updates."/>
    {error?<Message text={error}/>:null}
    {!data.notifications.length?<Empty title="You're all caught up" detail="New openings, offers and reminders will appear here."/>:null}
    {data.notifications.map(n=><Card key={n.id}><Txt bold size={17}>{n.title}</Txt>{n.body?<Txt muted>{n.body}</Txt>:null}<Txt muted size={12}>{new Date(n.sentAt).toLocaleString()}</Txt></Card>)}
  </Screen>;
}
