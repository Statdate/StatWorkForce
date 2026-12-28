import {router} from "expo-router";
import {discardCache} from "@/lib/discard-cache";
import {useCallback,useEffect,useRef,useState} from "react";
import {View,Text} from "react-native";
import * as Picker from "expo-document-picker";
import {portalSummary,savePortal,type PortalSummary,type Attachment,type Worker} from "@/lib/api";
import {Btn,Card,Field,Txt,Tag,Message,useSync} from "./employee-ui";
import {DocumentPreview} from "./document-preview";
import {ExpirationCalendar,expirationLabel} from "./expiration-calendar";

type Values=Record<string,string>;
const options=(items:string[])=>Object.fromEntries(items.map(v=>[v,v]));
function Choice({label,items,value,select}:{label:string;items:Values;value:string;select:(v:string)=>void}){
  const [open,set]=useState(false);
  return <View style={{gap:5}}>
    <Btn secondary title={label+" · "+(items[value]||"Select")+" "+(open?"−":"+")} onPress={()=>set(!open)}/>
    {open?Object.entries(items).map(([id,title])=><Btn key={id} secondary={value!==id} title={title} onPress={()=>{select(id);set(false);}}/>):null}
  </View>;
}
export function Portal({workers,initialMode="Requests",focusId}:{workers?:Worker[];initialMode?:"Requests"|"Documents";focusId?:string}){
  const [data,set]=useState<PortalSummary>(),[msg,tell]=useState(""),[busy,wait]=useState(false);
  const [mode,change]=useState<string>(initialMode),[form,edit]=useState<Values>({}),[file,attach]=useState<Attachment>();
  useEffect(()=>()=>discardCache(file?.uri),[file]);
  const [row,expand]=useState(""),[worker,pick]=useState("");
  const [error,fail]=useState("");
  const focus=useRef(focusId);
  const seq=useRef(0);
  const load=useCallback(async()=>{
    const id=++seq.current;
    try{const result=await portalSummary();if(seq.current===id){set(result);fail("");
      if(focus.current){
        const selected=result.requests.find(r=>r.id===focus.current);
        if(selected){expand(selected.id);edit({version:selected.updatedAt});}
        else if(!result.documents.some(d=>d.id===focus.current))tell("This item is no longer available.");
        focus.current=undefined;
      }}}
    catch(e){if(seq.current===id){set(undefined);fail(e instanceof Error?e.message:"Could not load portal.");}}
  },[]);
  useSync(load,false);
  if(!data)return error?<><Message text={error}/><Btn title="Try again" onPress={load}/></>:<Txt>Loading employee portal…</Txt>;
  const expense=mode==="Expense",publish=mode==="Publish",prefs=mode==="Preferences";
  const workerNames=Object.fromEntries((workers??[]).map(w=>[w.id,w.name+" · "+w.role]));
  const assignments=Object.fromEntries(data.options);
  function reset(next:string){
    change(next);expand("");attach(undefined);tell("");
    edit(next==="Preferences"?{location:data?.preferences?.location??"",workType:data?.preferences?.workType??"Any",shift:data?.preferences?.shift??"Any"}:
      {submissionKey:data?.submissionKey??""});
  }
  async function send(values:Values,attachment?:Attachment){
    if(busy)return;
    wait(true);tell("");
    try{await savePortal(values,attachment);reset(values.action==="publish"?"Documents":values.action==="referral"?"Referrals":"Requests");tell("Saved.");await load();if(values.action==="assessment")router.navigate("/(app)/skills");}
    catch(e){tell(e instanceof Error?e.message:"Refresh before retrying.");}
    finally{wait(false);}
  }
  async function choose(){
    try{
      const result=await Picker.getDocumentAsync({type:publish?"application/pdf":["application/pdf","image/*"],copyToCacheDirectory:true});
      if(!result.canceled){
        const selected=result.assets[0];
        if(selected.size&&selected.size>10*1024*1024){discardCache(selected.uri);tell("Choose a file up to 10 MB.");return;}
        attach(selected);
      }
    }catch{tell("Choose an available file.");}
  }
  const update=(key:string)=>(v:string)=>edit(prev=>({...prev,[key]:v}));
  const field=(key:string,label:string,maxLength:number)=><Field label={label} value={form[key]??""} onChangeText={update(key)} maxLength={maxLength} multiline={maxLength>200}/>;
  const menu=(key:string,label:string,items:Values)=><Choice label={label} items={items} value={form[key]} select={update(key)}/>;
  const first=(a:{id:string},b:{id:string})=>Number(b.id===focusId)-Number(a.id===focusId);
  const docs=data.documents.filter(d=>!workers||d.workerId===worker).sort(first);
  return <>
    <Txt bold size={20}>Employee portal</Txt>
    <View style={{flexDirection:"row",flexWrap:"wrap",gap:6}}>
      {(workers?["Requests","Documents","Publish","Team","Referrals"]:["Requests","Documents","Help","Expense","Preferences","Referrals",...(data.catalog.length?["Skills"]:[])]).map(m=>
        <Btn key={m} title={m} disabled={busy} secondary={mode!==m} onPress={()=>reset(m)}/>)}
    </View>
    {msg?<Message text={msg}/>:null}
    {mode==="Referrals"?<Card>
      <Txt bold>{data.referral.applications} applications · {data.referral.activated} activated</Txt>
      {workers?null:data.referral.code?<><Txt muted>Copy your referral link</Txt>
        <Text selectable>{"https://statworkforce.com/nurses?ref="+data.referral.code+"#signup"}</Text></>:
        <Btn disabled={busy} title="Create my referral link" onPress={()=>void send({action:"referral"})}/>}
    </Card>:mode==="Team"?<>
      <Txt bold>Staff work preferences</Txt>
      {data.preferencesByWorker.filter(w=>w.portalPreferences).map(({id,portalPreferences:p})=>
        <Card key={id}><Txt bold>{workerNames[id]??"Employee"}</Txt><Txt>{[p?.workType,p?.shift,p?.location].filter(Boolean).join(" · ")}</Txt></Card>)}
      {!data.preferencesByWorker.some(w=>w.portalPreferences)?<Txt muted>No preferences on file.</Txt>:null}
    </>:mode==="Skills"?<Card>
      {menu("code","Nursing self-assessment",Object.fromEntries(data.catalog))}
      <Btn disabled={busy||!form.code} title="Add to my skills" onPress={()=>void send({action:"assessment",code:form.code})}/>
    </Card>:mode==="Requests"?<>
      <Btn secondary title="Refresh requests" onPress={()=>void load()}/>
      {!data.requests.length?<Txt muted>No requests yet.</Txt>:null}
      {[...data.requests].sort(first).map(r=><Card key={r.id}>
        <Tag text={data.statusLabels[r.status]??r.status}/>
        {workers?<Txt bold>{r.name}</Txt>:null}
        <Txt muted>{r.category} · {new Date(r.updatedAt).toLocaleDateString()}</Txt>
        <Btn secondary title={r.subject+(row===r.id?" −":" +")} onPress={()=>{expand(row===r.id?"":r.id);edit({version:r.updatedAt});tell("");}}/>
        {row===r.id?<>
          <Txt>{r.details}</Txt>
          {r.amountCents!=null?<Txt bold>${(r.amountCents/100).toFixed(2)} · {expirationLabel(r.expenseDate??"")}</Txt>:null}
          {r.assignmentId?<Txt>{assignments[r.assignmentId]??"Assignment no longer active"}</Txt>:null}
          {r.receiptMime?<DocumentPreview id={r.id} source="receipt"/>:null}
          {r.reviewNote?<Txt>Agency reply · {r.reviewNote}</Txt>:null}
          {workers&&r.next.length?<>
            {menu("status","Decision",Object.fromEntries(r.next.map(s=>[s,data.statusLabels[s]])))}
            {field("note","Reply, reason or payment reference",1500)}
            {form.status==="PAID"?<Txt>Record a payment already made. This does not transfer money.</Txt>:null}
            <Btn disabled={busy||!r.next.includes(form.status)||form.version!==r.updatedAt} title="Save decision & notify employee"
              onPress={()=>void send({...form,action:"review",id:r.id})}/>
          </>:null}
        </>:null}
      </Card>)}
    </>:mode==="Documents"?<>
      {workers?<Choice label="Employee" items={workerNames} value={worker} select={pick}/>:null}
      {(!workers||worker)&&!docs.length?<Txt muted>No documents available.</Txt>:null}
      {docs.map(d=><Card key={d.id}><Txt bold>{d.title}</Txt><Txt muted>{data.documentKinds[d.kind]} · {expirationLabel(d.documentDate)}</Txt>
        <DocumentPreview id={d.id} source="document"/></Card>)}
    </>:prefs?<Card>
      {field("location","Preferred location",180)}
      {menu("workType","Work type",options(data.workTypes))}
      {menu("shift","Shift",options(data.preferredShifts))}
      <Btn disabled={busy} title="Save work preferences" onPress={()=>void send({...form,action:"preferences",keepAlerts:"yes"})}/>
    </Card>:<Card>
      {publish?<><Choice label="Employee" items={workerNames} value={worker} select={pick}/>
        {menu("kind","Document type",data.documentKinds)}{field("title","Document title",120)}</>:<>
        {menu("category","Category",options(expense?data.expenseCategories:data.supportCategories))}
        {field("subject","Subject",120)}{field("details","Details · omit patient information",3000)}
        {expense?<>{menu("assignment","Accepted assignment",assignments)}{field("amount","Amount in USD",10)}</>:null}
      </>}
      {expense||publish?<><ExpirationCalendar label={publish?"Document date":"Expense date"} value={form.date??""} onChange={update("date")}/>
        <Btn secondary title={file?.name??(publish?"Choose PDF · 10 MB max":"Attach receipt · PDF or image up to 10 MB")} onPress={()=>void choose()}/></>:null}
      <Btn disabled={busy||(publish?(!worker||!file):expense&&!file)}
        title={publish?"Publish PDF & notify "+(workerNames[worker]??"employee"):"Submit request"}
        onPress={()=>void send(publish?{...form,action:"publish",workerId:worker}:{...form,action:"request",kind:expense?"REIMBURSEMENT":"SUPPORT"},file)}/>
    </Card>}
  </>;
}
