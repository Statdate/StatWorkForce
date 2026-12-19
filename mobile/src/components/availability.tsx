import {useCallback,useRef,useState} from "react";
import {Pressable,View} from "react-native";
import {ApiError,getHours,updateHours,type Hours} from "@/lib/api";
import {useAuth} from "@/lib/auth-context";
import {Btn,Card,Field,Heading,Loading,Message,Screen,Txt,palette,s,useSync} from "./employee-ui";

const pad=(v:number)=>String(v).padStart(2,"0");
const label=(d:string)=>d.slice(5).replace("-","/")+"/"+d.slice(0,4);
const valid=(s:string)=>/^([01]\d|2[0-3]):?[0-5]\d$/.test(s);
export function Availability({back}:{back:()=>void}){
  const {signOut}=useAuth();
  const [info,setInfo]=useState<Awaited<ReturnType<typeof getHours>>|null>(null);
  const [month,setMonth]=useState(""),[dates,select]=useState<string[]>([]);
  const [start,from]=useState("0700"),[end,to]=useState("1900");
  const [saving,busy]=useState(false),[message,tell]=useState(""),[error,fail]=useState(""),[remove,confirm]=useState("");
  const seq=useRef(0);
  const load=useCallback(async()=>{
    const n=++seq.current;
    try{
      const fresh=await getHours();
      if(n!==seq.current)return;
      setInfo(fresh);setMonth(m=>m||fresh.today.slice(0,7));fail("");
    }catch(e){if(e instanceof ApiError&&e.status===401)await signOut();else fail("Could not refresh hours. Pull down to retry.");}
  },[signOut]);
  useSync(load);
  if(!info||!month)return <Screen><Btn title="‹ Work" secondary onPress={back}/><Loading error={error} load={load}/></Screen>;
  const [y,m]=month.split("-").map(Number);
  const first=new Date(Date.UTC(y,m-1,1)),offset=first.getUTCDay(),count=new Date(Date.UTC(y,m,0)).getUTCDate();
  const move=(n:number)=>setMonth(new Date(Date.UTC(y,m-1+n,1)).toISOString().slice(0,7));
  const saved=new Set(info.saved.map(h=>h.date));
  const a=start.replace(":",""),b=end.replace(":","");
  const ready=valid(start)&&valid(end)&&a!==b;
  async function save(slot?:Hours){
    if(saving)return;
    busy(true);tell("");
    try{
      const r=await updateHours(slot?{remove:slot}:{dates,start,end});
      if(slot){confirm("");tell(r.removed?"Hours removed.":"Those hours changed. Review the refreshed list.");}
      else{
        const skipped=r.skipped??[];
        tell(["Saved "+r.added!.length+" of "+dates.length+" dates.",...skipped.map(d=>label(d.date)+" · "+d.reason)].join("\n"));
        select(skipped.map(d=>d.date));
      }
    }catch(e){tell(e instanceof Error?e.message:"Check your hours before retrying.");}
    finally{await load();busy(false);}
  }
  return <Screen refresh={load}>
    <Btn title="‹ Work" secondary disabled={saving} onPress={back}/>
    <Heading title="My availability" subtitle="Tap all the dates you can start a shift. Times are Pacific."/>
    {error?<Message text={error}/>:null}
    <Card>
      <View style={[s.row,{justifyContent:"space-between"}]}>
        <Btn title="‹" secondary disabled={month<=info.today.slice(0,7)} onPress={()=>move(-1)}/>
        <Txt bold size={18}>{first.toLocaleDateString("en-US",{month:"long",year:"numeric",timeZone:"UTC"})}</Txt>
        <Btn title="›" secondary onPress={()=>move(1)}/>
      </View>
      <View style={{flexDirection:"row",flexWrap:"wrap"}}>
        {["Su","Mo","Tu","We","Th","Fr","Sa"].map(d=><View key={d} style={{width:"14.285%",alignItems:"center"}}><Txt muted size={13}>{d}</Txt></View>)}
        {Array.from({length:offset+count},(_,i)=>{
          const n=i-offset+1,date=month+"-"+pad(n),chosen=dates.includes(date),past=date<info.today;
          return n<1?<View key={i} style={{width:"14.285%"}}/>:
          <Pressable key={i} accessibilityRole="button" accessibilityLabel={label(date)} accessibilityState={{selected:chosen,disabled:past||saving}}
            disabled={past||saving} onPress={()=>{tell("");select(ds=>ds.includes(date)?ds.filter(d=>d!==date):[...ds,date].sort());}}
            style={{width:"14.285%",minHeight:44,justifyContent:"center",alignItems:"center",borderRadius:10,opacity:past?.25:1,backgroundColor:chosen?"#f7d9df":"white",borderWidth:chosen?1:0,borderColor:palette.red}}>
            <Txt bold={chosen}>{n}</Txt><View style={{width:6,height:6,borderRadius:3,backgroundColor:saved.has(date)?palette.teal:"transparent"}}/>
          </Pressable>;
        })}
      </View>
      <Txt muted size={13}>Pink = selected · Green dot = saved hours</Txt>
      <Txt bold>{dates.length} selected</Txt>
      {dates.length?<><Txt>{dates.map(label).join(", ")}</Txt><Btn title="Clear selection" secondary disabled={saving} onPress={()=>select([])}/></>:null}
    </Card>
    <Card>
      <Txt bold size={18}>Hours for all selected dates</Txt>
      <View style={s.row}>{[["Days","0700","1900"],["Nights","1900","0700"]].map(([title,x,y])=><Btn key={title} title={title} disabled={saving} secondary={a!==x||b!==y} onPress={()=>{from(x);to(y);}}/>)}</View>
      <View style={{flexDirection:"row",gap:10}}>
        <View style={{flex:1}}><Field label="Start" keyboardType="number-pad" editable={!saving} maxLength={5} value={start} onChangeText={from}/></View>
        <View style={{flex:1}}><Field label="End" keyboardType="number-pad" editable={!saving} maxLength={5} value={end} onChangeText={to}/></View>
      </View>
      <Txt muted>{ready?(b<a?"Ends the following day.":"Ends the same day."):"Enter different 24-hour times, like 0730 and 1600."}</Txt>
      <Btn title={saving?"Saving…":"Save "+dates.length+(dates.length===1?" date":" dates")} disabled={!!error||saving||!ready||!dates.length} onPress={()=>void save()}/>
      {message?<Message text={message}/>:null}
    </Card>
    <Txt bold size={20}>Upcoming hours ({info.saved.length})</Txt>
    {info.saved.map(h=><Card key={h.id}><Txt bold>{h.label}</Txt>
      {remove===h.id?<><Btn title="Confirm removal" disabled={saving} onPress={()=>void save(h)}/><Btn title="Cancel" secondary onPress={()=>confirm("")}/></>:<Btn title="Remove" secondary disabled={saving} onPress={()=>confirm(h.id)}/>}
    </Card>)}
  </Screen>;
}
