import {Onboarding,Applications} from "@/components/onboarding";
import {requestQueue,volunteers} from "@/lib/work-queue";
import {TravelSchedule} from "@/components/travel-schedule";
import {WorkerTasks} from "@/components/tasks";
import {Portal} from "@/components/portal";
import {Timecards} from "@/components/timecards";
import {ReviewChecks} from "@/components/review-checks";
import {useCallback,useEffect,useRef,useState} from "react";
import {Linking,Platform,Pressable,View} from "react-native";
import {SafeAreaView} from "react-native-safe-area-context";
import * as Notifications from "expo-notifications";
import {useAuth} from "@/lib/auth-context";
import {AdminPreferences} from "@/components/admin-preferences";
import {getItem,setItem} from "@/lib/storage";
import {CompactUI} from "@/components/employee-ui";
import {ApiError,getBoard,manageShift,type Board,type Worker,type Candidate,type StaffingRequest} from "@/lib/api";
import {Btn,Card,Field,Message,Screen,Tag,Txt,palette,s,useSync} from "@/components/employee-ui";

function Call({worker}:{worker:Worker}){
  const [error,set]=useState(false);
  const phone=worker.phone?.trim().replace(/[().\s-]/g,"");
  if(!phone||!/^\+?\d{7,15}$/.test(phone))return <Txt muted>No callable number</Txt>;
  return <><Btn title={"Call "+worker.phone} secondary onPress={()=>void Linking.openURL("tel:"+phone).catch(()=>set(true))}/>
    {error?<Message text="This device couldn’t open the phone app."/>:null}</>;
}

function Match({r,c,w,submit,busy}:{r:StaffingRequest;c:Candidate;w:Worker;submit:(body:object)=>void;busy:boolean}){
  const [confirm,set]=useState(false);
  const status=c.accepted?"Accepted":c.offer?"Awaiting response":c.declined?"Declined":c.interested?"Interested":c.available?"Available":"Confirm hours";
  return <View style={{gap:9,borderTopWidth:1,borderColor:palette.line,paddingTop:14}}>
    <Txt bold size={17}>{w.name}</Txt><Tag text={status} tone={c.accepted||c.available?"good":"warn"}/>
    <Txt muted>{c.clearance}</Txt><Call worker={w}/>
    {c.retry?<Btn secondary title="Retry failed email" disabled={busy} onPress={()=>submit({action:"retry",worker:w.id})}/>:null}
    {c.offer||r.remaining>0?confirm?<View style={{gap:10}}>
      <Txt bold>{w.name} · {r.facility}</Txt><Txt>{r.when}</Txt>
      <Txt>{c.accepted?"Confirm you coordinated this cancellation with the nurse and facility.":c.offer?"Remove this pending offer?":c.available?"Send this private offer? The nurse must accept it.":"Confirm you verified availability directly with the nurse before sending."}</Txt>
      <Btn disabled={busy} title={c.accepted?"Cancellation coordinated · Remove":c.offer?"Confirm removal":c.available?"Send offer":"Hours confirmed · Send offer"} onPress={()=>{
        set(false);
        submit(c.offer?{action:"release",worker:w.id,offer:c.offer,...(c.accepted?{accepted:c.accepted,coordinated:"yes"}:{})}:{action:"match",worker:w.id,...(!c.available?{confirmed:"yes"}:{})});
      }}/>
      <Btn title="Cancel" secondary onPress={()=>set(false)}/>
    </View>:<Btn title={c.offer?"Remove match":"Review offer"} disabled={busy} secondary={!!c.offer} onPress={()=>set(true)}/>:null}
  </View>;
}

function VolunteerList({request,busy,approve}:{request:StaffingRequest;busy:boolean;approve:(id:string)=>void}){
  const [review,choose]=useState("");
  const people=volunteers(request);
  if(!people.length)return null;
  return <View style={{gap:8,padding:10,borderRadius:10,backgroundColor:"#eaf6f2"}}>
    <Txt bold>{people.length===1?"Volunteer":people.length+" volunteers"}</Txt>
    {people.map(v=>{
      const eligible=request.candidates.find(c=>c.worker===v.worker&&c.interested&&!c.offer&&!c.declined);
      return <View key={v.worker} style={{gap:5,borderTopWidth:1,borderColor:palette.line,paddingTop:6}}>
        <Txt bold size={17}>{v.name}</Txt>
        <Txt muted>{eligible?.clearance??"Check active status, specialty or schedule conflict."}</Txt>
        {eligible?review===v.worker?<View style={{gap:6}}>
          <Txt>Confirm {v.name} for {request.started?"remaining hours at ":""}{request.facility} · {request.when}? This notifies the nurse and hospital. Clearance must be complete.</Txt>
          <Btn title={request.started?"Confirm remaining hours":"Confirm assignment"} disabled={busy} onPress={()=>{choose("");approve(v.worker);}}/>
          <Btn title="Cancel" secondary disabled={busy} onPress={()=>choose("")}/>
        </View>:<Btn title="Approve" disabled={busy} onPress={()=>choose(v.worker)}/>:null}
      </View>;
    })}
  </View>;
}

export default function Admin(){
  const {signOut}=useAuth();
  const [compact,setCompact]=useState(true),[mode,setMode]=useState<"all"|"review"|"volunteers">("all");
  useEffect(()=>{void getItem("admin_text").then(v=>setCompact(v!=="standard")).catch(()=>{});},[]);
  async function resize(value:boolean){
    await setItem("admin_text",value?"compact":"standard");
    setCompact(value);
  }
  const [board,setBoard]=useState<Board|null>(null),[tab,show]=useState("Requests"),[selected,select]=useState("");
  const [query,search]=useState(""),[message,tell]=useState(""),[error,fail]=useState(""),[saving,busy]=useState(false);
  const [fromAlert,markAlert]=useState(false),[opening,setOpening]=useState(false);
  const lastTap=useRef("");
  const seq=useRef(0),submitting=useRef(false);
  const load=useCallback(async()=>{
    const n=++seq.current;
    try{const fresh=await getBoard();if(n===seq.current){setBoard(fresh);fail("");}}
    catch(e){if(n!==seq.current)return;if(e instanceof ApiError&&e.status===401){setBoard(null);await signOut();}else fail("Updates paused. Pull down to retry.");}
    finally{if(n===seq.current)setOpening(false);}
  },[signOut]);
  useSync(load);
  const openAlert=useCallback((id?:string)=>{
    tell("");search("");setMode("all");
    markAlert(!!id);select(id||"");show(id?"Requests":"Alerts");
    setOpening(!!id);void load();
  },[load]);
  useEffect(()=>{
    if(Platform.OS==="web")return;
    const open=(response:Notifications.NotificationResponse)=>{
      const {identifier,content}=response.notification.request;
      const data=content.data;
      // Previous releases only sent requestId. Resolve it against the owner board.
      const id=typeof data?.requestId==="string"?data.requestId.trim():"";
      if(!data||(!id&&data.admin!==true))return;
      if(lastTap.current===identifier)return;
      lastTap.current=identifier;
      if(data.destination==="Timecards"||data.destination==="Workers"){
        const worker=typeof data.workerId==="string"?data.workerId:"";
        markAlert(true);tell("");setMode("all");search("");
        select(data.destination==="Workers"?worker:id);show(data.destination);void load();
      }else openAlert(id);
    };
    const sub=Notifications.addNotificationResponseReceivedListener(open);
    const incoming=Notifications.addNotificationReceivedListener(notification=>{
      const data=notification.request.content.data;
      if(data?.admin===true||typeof data?.requestId==="string")void load();
    });
    const last=Notifications.getLastNotificationResponse();
    if(last)open(last);
    return ()=>{sub.remove();incoming.remove();};
  },[openAlert,load]);
  useEffect(()=>{
    if(Platform.OS==="web"||opening||!board||!lastTap.current)return;
    // Leave the tap pending if the biometric lock interrupts navigation.
    if(Notifications.getLastNotificationResponse()?.notification.request.identifier===lastTap.current)
      Notifications.clearLastNotificationResponse();
  },[board,opening]);
  async function submit(r:StaffingRequest,body:object){
    if(submitting.current||saving||error)return;
    submitting.current=true;
    busy(true);tell("");
    try{tell((await manageShift({id:r.id,version:r.version,...body})).message);}
    catch(e){tell(e instanceof Error?e.message:"Review the latest status.");}
    finally{try{await load();}finally{submitting.current=false;busy(false);}}
  }
  const contract=board?.contracts?.find(c=>c.dates.some(d=>d.id===selected));
  const detail=board?.requests.find(r=>r.id===selected);
  const urgent=board?.requests.find(r=>r.started&&volunteers(r).length>0);
  const workers=board?.workers.filter(w=>fromAlert&&selected&&tab==="Workers"&&!query.trim()?w.id===selected:[w.name,w.role,...w.specialties,w.phone].join(" ").toLowerCase().includes(query.trim().toLowerCase()))??[];
  const {requests,reviewCount,volunteerShifts}=requestQueue(board?.requests??[],mode,query);
  return <CompactUI.Provider value={compact}><SafeAreaView style={{flex:1,backgroundColor:palette.light}}>
    <View style={{paddingHorizontal:12,paddingVertical:6,gap:5}}>
      <View style={[s.row,{justifyContent:"space-between"}]}><Txt bold size={20}>Stat Workforce Admin</Txt><Btn title="Sign out" secondary onPress={signOut}/></View>
      <View style={{flexDirection:"row",gap:4}}>{["Requests","Workers","Alerts","Settings"].map(t=><View key={t} style={{flex:1}}><Btn title={t} secondary={(tab==="Timecards"?"Workers":tab)!==t} onPress={()=>{markAlert(false);show(t);select("");tell("");search("");void load();}}/></View>)}</View>
      {urgent&&!error&&!(tab==="Requests"&&selected===urgent.id)?<Pressable accessibilityRole="button"
        accessibilityLiveRegion="polite" onPress={()=>openAlert(urgent.id)}
        style={{backgroundColor:"#fff2d6",borderRadius:10,paddingHorizontal:12,paddingVertical:8,minHeight:44}}>
        <Txt bold>Remaining hours · Review request ›</Txt>
        <Txt>{volunteers(urgent)[0].name} · {urgent.facility}</Txt>
      </Pressable>:null}
      {error||message?<Message text={error||message}/>:null}
    </View>
    <Screen key={tab+(tab==="Requests"?selected:"")} refresh={tab==="Settings"?undefined:load}>
      {tab==="Settings"?<AdminPreferences compact={compact} resize={resize}/>:null}
      {!board&&tab!=="Settings"?<Btn title={error?"Retry":"Loading…"} onPress={load}/>:null}
      {board&&tab==="Requests"&&!selected?<>{board.contracts?.map(c=><TravelSchedule key={c.id+c.worker} contract={c} load={load}/>)}<Txt bold size={22}>Staffing requests ({requests.length})</Txt>
        <Field label="Find a request" placeholder="Hospital, unit or nurse" value={query} onChangeText={search}/>
        <View style={[s.row,{flexWrap:"wrap"}]}>
          <Btn title="All" secondary={mode!=="all"} onPress={()=>setMode("all")}/>
          <Btn title={"Needs review ("+reviewCount+")"} secondary={mode!=="review"} onPress={()=>setMode("review")}/>
          <Btn title={"Shifts with volunteers ("+volunteerShifts+")"} secondary={mode!=="volunteers"} onPress={()=>setMode("volunteers")}/>
        </View>
        {query.trim()||mode!=="all"?<Btn secondary title="Clear filters" onPress={()=>{search("");setMode("all");}}/>:null}
        {!requests.length?<Txt muted>{query.trim()?"No matching requests.":mode==="volunteers"?"No volunteers waiting for approval.":mode==="review"?"All caught up.":"No upcoming requests."}</Txt>:null}
        {requests.map(r=><Card key={r.id}>
          <View style={s.row}><Tag text={r.listing?"Agency posting":"Hospital request"}/><Tag text={r.started?"Remaining hours":volunteers(r).length?"Volunteer review":r.reviewed?"Reviewed":"Needs review"} tone={r.reviewed&&!r.started&&!volunteers(r).length?"good":"warn"}/></View>
          <Txt bold size={19}>{r.facility}</Txt>{r.confirmedNames?.length?<Txt bold>Confirmed · {r.confirmedNames.join(", ")}</Txt>:null}<Txt>{r.unit} · {r.role} · {r.weeks?r.weeks+" weeks":"Registry"}</Txt>
          <Txt>{r.when}</Txt><Txt muted>{r.remaining} open · {r.candidates.filter(c=>c.accepted).length} accepted · {r.candidates.filter(c=>c.offer&&!c.accepted).length} pending</Txt>
          <VolunteerList key={r.version} request={r} busy={saving||!!error} approve={worker=>void submit(r,{action:"confirm",worker})}/>
          <Btn title="View request" secondary onPress={()=>{select(r.id);tell("");}}/>
        </Card>)}</>:null}
      {tab==="Requests"&&selected?<><Btn title={fromAlert?"‹ Alerts":"‹ All requests"} secondary onPress={()=>{if(fromAlert)show("Alerts");markAlert(false);select("");tell("");}}/>
        {opening?<Txt muted>Opening request…</Txt>:error?<Btn title="Retry request" onPress={load}/>:!detail&&contract?<TravelSchedule initiallyOpen contract={contract} load={load}/>:!detail?<Message text="This request is no longer open. No action was taken."/>:<Card>
          <Txt bold size={21}>{detail.facility}</Txt>{detail.confirmedNames?.length?<Txt bold>Confirmed · {detail.confirmedNames.join(", ")}</Txt>:null}<Txt>{[detail.city,detail.unit,detail.specialty,detail.role].filter(Boolean).join(" · ")}</Txt>
          <Txt bold>{detail.when}</Txt>
          {detail.weeks?<Txt>{detail.weeks} weeks · {detail.weeklyHours} hrs/week</Txt>:null}
          <Txt>{detail.remaining} of {detail.quantity} open</Txt>
          {detail.started?<Tag text="Shift underway · Remaining hours only" tone="warn"/>:null}
          {detail.weeks&&detail.notes?<Txt>{detail.notes}</Txt>:detail.shiftNotes?<Txt>{detail.shiftNotes}</Txt>:null}
          {fromAlert&&!detail.weeks&&!volunteers(detail).length?<Txt muted>{detail.remaining?"No volunteers are waiting for approval.":"This shift is filled."}</Txt>:null}
          <VolunteerList key={detail.version} request={detail} busy={saving||!!error} approve={worker=>void submit(detail,{action:"confirm",worker})}/>
          {!detail.started?<>
          {detail.reviewed?<Tag text="Reviewed" tone="good"/>:<Btn title="Mark reviewed" disabled={saving||!!error} onPress={()=>void submit(detail,{action:"review"})}/>}
          <Txt muted>Marking a request reviewed does not assign a nurse. Approve a volunteer or send a direct offer.</Txt>
          <Txt bold size={18}>Nurses and offers</Txt>
          {!detail.candidates.length?<Txt muted>No eligible nurses found.</Txt>:null}
          {detail.candidates.filter(c=>!volunteers(detail).some(v=>v.worker===c.worker)).map(c=>{
            const w=board?.workers.find(w=>w.id===c.worker);
            return w?<Match key={detail.version+c.worker+String(c.available)+c.clearance} w={w} c={c} r={detail} busy={saving||!!error} submit={body=>void submit(detail,body)}/>:null;
          })}
          </>:null}
        </Card>}
      </>:null}
      {board&&tab==="Workers"?<>
        <Applications/>
        <Btn secondary title="Employee requests & documents" onPress={()=>{markAlert(false);show("Portal");}}/>
        <Btn title={"Shift timecards · "+board.cards.filter(c=>c.corrections?.some(v=>v.approved===null)).length+" pending"} secondary onPress={()=>{markAlert(false);show("Timecards");}}/>
        <Field label="Find workers" placeholder="Name, specialty or phone" value={query} onChangeText={value=>{markAlert(false);select("");search(value);}}/>
        {fromAlert&&selected?<Btn secondary title="Show all workers" onPress={()=>{markAlert(false);select("");search("");}}/>:null}
        <Txt muted>{workers.length} active workers</Txt>
        {workers.map(w=><Card key={w.id}>
          <Txt bold size={19}>{w.name} · {w.role}</Txt><Txt muted>{w.specialties.join(" · ")}</Txt><Call worker={w}/>
          {w.hours.length?<Btn secondary title={selected===w.id?"Hide hours":"Availability ("+w.hours.length+")"} onPress={()=>select(selected===w.id?"":w.id)}/>:<Txt muted>No upcoming hours</Txt>}
          <Onboarding worker={w.id}/>
          <WorkerTasks worker={w} today={board.today} load={load}/>
          <ReviewChecks worker={w} board={board} load={load}/>
          {selected===w.id?w.hours.map(h=><Txt key={h}>{h}</Txt>):null}
        </Card>)}
      </>:null}
      {board&&tab==="Timecards"?<><Btn title={fromAlert?"‹ Alerts":"‹ Workers"} secondary onPress={()=>{show(fromAlert?"Alerts":"Workers");select("");markAlert(false);}}/><Txt bold size={22}>Timecards</Txt><Timecards cards={board.cards} focusId={fromAlert?selected:undefined} reviewReload={load}/></>:null}
      {board&&tab==="Portal"?<><Btn title={fromAlert?"‹ Alerts":"‹ Workers"} secondary onPress={()=>{show(fromAlert?"Alerts":"Workers");select("");markAlert(false);}}/><Portal workers={board.workers} focusId={fromAlert?selected:undefined}/></>:null}
      {board&&tab==="Alerts"?<>
        <Txt bold size={22}>Staffing activity</Txt>
        <Btn secondary title="Notification settings" onPress={()=>{show("Settings");tell("");}}/>
        {!board.alerts.length?<Txt>No recent activity.</Txt>:null}
        {board.alerts.map(a=>{
          const id=a.payload?.requestId;
          const portal=a.payload?.portalId||/expense request|employee help request/i.test(a.title);
          const destination=portal?"Portal":/time ?card|punch|timesheet/i.test(a.title)?"Timecards":
            /availability|credential|license|employee|worker|application|staff profile/i.test(a.title)?"Workers":"Requests";
          const content=<Card>
            <Txt bold>{a.title}</Txt>{a.body?<Txt>{a.body}</Txt>:null}
            <Txt muted size={13}>{new Date(a.sentAt).toLocaleString()}</Txt>
            <Txt bold size={14}>View details ›</Txt>
          </Card>;
          return <Pressable key={a.id} accessibilityRole="button"
            accessibilityLabel={[a.title,a.body,"View details"].filter(Boolean).join(". ")}
            onPress={()=>{
              if(id&&!portal&&destination!=="Timecards")return openAlert(id);
              markAlert(true);select(destination==="Workers"?a.payload?.workerId||"":destination==="Timecards"?id||"":a.payload?.portalId||"");search("");tell("");setMode("all");show(destination);void load();
            }} style={({pressed})=>({opacity:pressed?0.65:1})}>
            {content}
          </Pressable>;
        })}
      </>:null}
    </Screen>
  </SafeAreaView></CompactUI.Provider>;
}
