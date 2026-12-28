import {ExpirationCalendar} from "./expiration-calendar";
import {useState} from "react";
import {Btn,Card,Field,Txt} from "@/components/employee-ui";
import {manageShift,type Contract} from "@/lib/api";

export function TravelSchedule({contract:c,load,initiallyOpen=false}:{contract:Contract;initiallyOpen?:boolean;load:()=>Promise<void>}){
  const [open,toggle]=useState(initiallyOpen),[busy,setBusy]=useState(false),[notice,tell]=useState("");
  const [date,setDate]=useState(""),[start,setStart]=useState(""),[end,setEnd]=useState(""),[count,setCount]=useState("1");
  async function send(){
    if(busy)return;
    setBusy(true);tell("");
    try{
      const result=await manageShift({action:"schedule",id:c.id,worker:c.worker,date,start,end,count});
      tell(result.message);setDate("");setCount("1");await load();
    }catch(e){tell(e instanceof Error?e.message:"Could not send travel offers.");}
    finally{setBusy(false);}
  }
  return <Card>
    <Btn secondary title={(open?"Hide":"Schedule")+" travel · "+c.name+" · "+c.facility+" · "+c.unit} onPress={()=>toggle(!open)}/>
    {open?<><Txt>{c.start} – {c.last} · First shift {c.first}</Txt>
      {c.dates.map(d=><Txt key={d.id}>{d.when} · {d.status}</Txt>)}
      <ExpirationCalendar label="Next shift date" value={date} onChange={setDate}/>
      <Field label="Start (HH:MM Pacific)" value={start} onChangeText={setStart}/>
      <Field label="End (HH:MM Pacific)" value={end} onChangeText={setEnd}/>
      <Field label="Weekly occurrences including this date" value={count} onChangeText={setCount}/>
      <Btn disabled={busy||!date||!start||!end||!count} title={busy?"Sending…":"Send private shift offers"} onPress={()=>void send()}/>
      {notice?<Txt>{notice}</Txt>:null}</>:null}
  </Card>;
}
