import {useState} from "react";
import {View} from "react-native";
import {manageShift,type Worker,type Board} from "@/lib/api";
import {Btn,Field,Message,Txt,Tag,palette} from "./employee-ui";
export function ReviewChecks({worker,board,load}:{worker:Worker;board:Board;load:()=>Promise<void>}){
  const [open,expand]=useState(false),[assign,list]=useState(false),[selected,pick]=useState(""),[date,setDate]=useState(board.today),[renew,setRenew]=useState(""),[busy,setBusy]=useState(false),[message,tell]=useState("");
  async function submit(key:string,item?:Worker["checks"][number]){
    setBusy(true);tell("");
    try{
      const result=await manageShift({action:"check",worker:worker.id,key,...(item?{id:item.id,version:item.version,date,renew:renew||undefined}:{})});
      tell(result.message);pick("");list(false);
    }catch(e){tell(e instanceof Error?e.message:"Check dates and try again.");}
    finally{await load();setBusy(false);}
  }
  return <>
    <Btn secondary title={open?"Hide screening":"Health & background checks"} onPress={()=>expand(!open)}/>
    {open?<>
      <Txt muted>Record verified completion only. Keep results and medical details outside the app.</Txt>
      {message?<Message text={message}/>:null}
      {worker.checks.map(c=><View key={c.id} style={{gap:9,borderTopWidth:1,borderColor:palette.line,paddingTop:10}}>
        <Txt bold>{c.name}</Txt>
        <Tag tone={!c.completed?"warn":c.expires&&c.expires.slice(0,10)<board.today?"bad":"good"} text={c.completed?"Completed "+c.completed.slice(0,10)+(c.expires?" · Renew by "+c.expires.slice(0,10):""):"Pending"}/>
        {selected===c.id+c.version?<><Field label="Completed on (YYYY-MM-DD)" value={date} onChangeText={setDate}/><Field label="Renew by (optional YYYY-MM-DD)" value={renew} onChangeText={setRenew}/>
          <Btn title="Confirm verified completion" disabled={busy} onPress={()=>void submit(c.key,c)}/><Btn title="Cancel" secondary onPress={()=>pick("")}/></>:
          <Btn secondary title={c.completed?"Update verification":"Record completion"} onPress={()=>{pick(c.id+c.version);setDate(board.today);setRenew("");}}/>}
      </View>)}
      <Btn secondary title={assign?"Close list":"Assign a check"} onPress={()=>list(!assign)}/>
      {assign?Object.entries(board.options).filter(([key])=>!worker.checks.some(c=>c.key===key&&!c.facility)).map(([key,title])=><Btn key={key} secondary disabled={busy} title={"+ "+title} onPress={()=>void submit(key)}/>):null}
    </>:null}
  </>;
}
