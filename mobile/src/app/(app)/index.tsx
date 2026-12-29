import {Onboarding} from "@/components/onboarding";
import {offerFirst} from "@/lib/work-queue";
import {MyTasks} from "@/components/tasks";
import {Portal} from "@/components/portal";
import {Timecards} from "@/components/timecards";
import {useLocalSearchParams,router} from "expo-router";
import { Availability } from "@/components/availability";
import { useRef,useState } from 'react';
import { Pressable,Text,View } from 'react-native';
import { useEmployee,Loading,Screen,Heading,Card,Txt,Btn,Tag,Message,Empty,palette,s } from '@/components/employee-ui';
import { employeeAction,type EmployeeJob } from '@/lib/api';
const day=(d:string)=>new Date(d).toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric',timeZone:'America/Los_Angeles'});
const time=(d:string)=>new Date(d).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',timeZone:'America/Los_Angeles'});
export default function Work(){
  const params=useLocalSearchParams<{job?:string;portal?:string;screenFromAlert?:string;record?:string;noticeId?:string}>();
  return <WorkView key={params.noticeId||"work"} {...params}/>;
}
function WorkView({job,portal,screenFromAlert,record}:{job?:string;portal?:string;screenFromAlert?:string;record?:string}){
  const {data,busy,error,load}=useEmployee(true);
  const [hours,setHours]=useState(screenFromAlert==="availability");
  const [tab,setTab]=useState<string>(screenFromAlert==="travel"||screenFromAlert==="activity"?screenFromAlert:"registry"),[message,setMessage]=useState(''),[saving,setSaving]=useState(false);
  const [declining,confirmDecline]=useState("");
  const submitting=useRef(false),previousTab=useRef(tab);
  if(!data)return <Loading error={error} load={load}/>;
  function clearAlert(){router.setParams({job:"",portal:"",noticeId:"",record:"",screenFromAlert:""});}
  const back=<Btn secondary title="‹ My work" onPress={clearAlert}/>;
  if(portal&&!job)return <Screen>{back}<Portal initialMode={portal==="Documents"?"Documents":"Requests"} focusId={record}/></Screen>;
  if(!job&&screenFromAlert==="clock"){
    return <Screen refresh={load}>{back}<Timecards cards={data.cards} focusId={record} reload={load}/></Screen>;
  }
  if(!job&&screenFromAlert==="tasks")return <Screen refresh={load}>{back}{data.tasks?.length?<MyTasks expanded tasks={data.tasks} today={data.today??""}/>:<Txt>No outstanding tasks.</Txt>}</Screen>;
  if(hours&&!job)return <Availability back={()=>{setHours(false);clearAlert();void load();}}/>;
  const activity=(j:EmployeeJob)=>!!(j.response?.interestedAt||j.response?.matchedAt);
  const offers=data.jobs.filter(j=>j.response?.matchedAt&&!j.response?.acceptedAt);
  const visible=job?data.jobs.filter(j=>j.id===job):data.jobs.filter(j=>tab==='activity'?activity(j):!activity(j)&&(tab==='travel'?!!j.weeks:!j.weeks));
  if(!job&&tab==="activity")visible.sort(offerFirst);
  async function act(body:object){if(submitting.current)return;submitting.current=true;confirmDecline('');setSaving(true);setMessage('');try{const r=await employeeAction(body);setMessage(r.message??'Saved.');await load();}catch(e){setMessage(e instanceof Error?e.message:'Try again.');}finally{submitting.current=false;setSaving(false);}}
  const card=data.cards.find(c=>c.requestId===job);
  const active=data.cards.filter(c=>!["Completed","No punches"].includes(c.state));
  function goBack(){setHours(false);clearAlert();}
  if(job&&(card||!visible.length))return <Screen refresh={load}>
    <Btn title="‹ All work" secondary onPress={goBack}/>
    {card?<Timecards cards={[card]} focusId={job} reload={load}/>:<Message text={error||"This opening is no longer available. Check My work for your current offers."}/>}
  </Screen>;
  if(!job&&tab==="clock")return <Screen refresh={load} busy={busy}>
    <Btn secondary title="‹ Back to work" onPress={()=>setTab(previousTab.current)}/>
    <Heading title="Time clock" subtitle="Current shifts and history"/>
    {error?<Message text={error}/>:null}
    <Timecards cards={data.cards} reload={load}/>
  </Screen>;
  return <Screen key={job||tab} refresh={load} busy={busy}>
    {job?<Btn title="‹ All work" secondary onPress={goBack}/>:<>
    <Heading title={'Hi, '+data.profile.firstName} subtitle="Find your next assignment."/>
    <Btn title={active.length?"Time clock · "+active.length+" active":"Time clock & completed shifts"} secondary={!active.length} onPress={()=>{previousTab.current=tab;setTab("clock");}}/>
    {offers.length>0&&tab!=='activity'?<Card><Tag text="Response needed" tone="warn"/><Txt bold size={20}>{offers.length} new assignment {offers.length===1?'offer':'offers'}</Txt><Btn title="Review offers" onPress={()=>setTab('activity')}/></Card>:null}
    <Onboarding/>
    <MyTasks tasks={data.tasks??[]} today={data.today??""}/>
    <Btn secondary title="Documents, expenses & help" onPress={()=>router.setParams({portal:"open",record:""})}/>
    <Btn title="Add availability" onPress={()=>setHours(true)}/>
    <View style={{flexDirection:'row',backgroundColor:'#e7ebef',borderRadius:13,padding:4,gap:3}}>
      {['registry','travel','activity'].map((t,i)=><Pressable key={t} accessibilityRole="tab" accessibilityState={{selected:t===tab}} onPress={()=>setTab(t)} style={{flex:1,paddingVertical:12,borderRadius:10,backgroundColor:t===tab?'#fff':'transparent'}}><Text style={{textAlign:'center',fontSize:13,fontWeight:'700',color:t===tab?palette.red:palette.muted}}>{['Registry','Travel','My work'][i]}</Text></Pressable>)}
    </View>
    <Txt bold size={18}>{tab==='registry'?'Available shifts':tab==='travel'?'Travel contracts':'My applications & offers'}</Txt>
    <Txt muted size={13}>{visible.length} {visible.length===1?'assignment':'assignments'} · Pacific time</Txt>
    </>}
    {error||message?<Message text={error||message}/>:null}
    {!visible.length?<Empty title={tab==='activity'?'No activity yet':'Nothing available right now'} detail={tab==='activity'?'Your interest and private offers appear here.':'Enable job notifications from your profile to hear about new openings.'}/>:null}
    {visible.map(j=>{
      const offer=j.response?.matchedAt&&!j.response?.acceptedAt, accepted=j.response?.acceptedAt,interested=j.response?.interestedAt;
      const shiftCard=accepted?data.cards.find(c=>c.requestId===j.id):undefined;
      const eligible=data.profile.nurseType===j.nurseType&&data.profile.specialties.includes(j.specialty);
      return <Card key={j.id}>
        <View style={s.row}><Tag text={j.contractId?'Travel shift':j.weeks?'Travel contract':'Registry shift'}/><Tag text={accepted?(shiftCard?.state??'Confirmed'):offer?'Offer pending':interested?(j.weeks?'Interest sent':'Volunteered · awaiting approval'):j.remaining+' open'} tone={accepted?'good':offer?'warn':'neutral'}/></View>
        <Txt size={21} bold>{j.specialty} {j.nurseType}</Txt><Txt muted>{j.client.facilityName}{j.client.city?' · '+j.client.city:''}</Txt>
        <View style={{borderTopWidth:1,borderColor:palette.line,paddingTop:10,gap:3}}>
          <Txt bold>{day(j.startsAt)} · {time(j.startsAt)} – {day(j.startsAt)!==day(j.endsAt)?day(j.endsAt)+" ":""}{time(j.endsAt)}</Txt><Txt muted>{j.weeks?j.weeks+' weeks · '+(j.weeklyHours??'TBD')+' hrs/week · First shift shown':j.unit}</Txt>
        </View>
        {!j.weeks&&!offer&&!accepted?<Txt muted size={13}>Volunteer only if you can work this shift. Admin approval confirms your assignment. Wait for clearance before reporting.</Txt>:null}
        {offer?<><Btn disabled={saving} title="Accept offer" onPress={()=>act({action:'offer',id:j.id,offer:j.response!.matchedAt,decision:'accept'})}/>{declining===j.id+j.response!.matchedAt?<><Txt>{j.contractId?"Decline this date only? Your other travel shifts will stay scheduled.":"Decline this offer and release your spot?"}</Txt>
          <Btn secondary disabled={saving} title="Go back" onPress={()=>confirmDecline("")}/>
          <Btn disabled={saving} title="Confirm decline" onPress={()=>act({action:'offer',id:j.id,offer:j.response!.matchedAt,decision:'decline'})}/></>:<Btn disabled={saving} secondary title="Decline offer" onPress={()=>confirmDecline(j.id+j.response!.matchedAt)}/>}
          <Txt muted size={12}>Acceptance requires completed clearance. Check your schedule before accepting.</Txt></>:accepted?shiftCard?<Btn secondary title="View timecard" onPress={()=>router.setParams({job:j.id})}/>:<Txt muted>Wait for final reporting instructions from Stat Workforce.</Txt>:interested?<Btn disabled={saving} secondary title={j.weeks?"Withdraw interest":"Withdraw volunteer request"} onPress={()=>act({action:'interest',id:j.id,withdraw:true})}/>:<Btn disabled={saving||!eligible} title={eligible?(j.weeks?'Submit interest':'Volunteer for shift'):'Contact Stat Workforce about specialty'} onPress={()=>act({action:'interest',id:j.id,withdraw:false})}/>}
      </Card>;
    })}
  </Screen>;
}
