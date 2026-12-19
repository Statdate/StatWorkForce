import { useState } from 'react';
import { Pressable,Text,View } from 'react-native';
import { useEmployee,Loading,Screen,Heading,Card,Txt,Btn,Tag,Message,Empty,palette,s } from '@/components/employee-ui';
import { employeeAction,type Assessment } from '@/lib/api';
export default function Skills(){
  const {data,busy,error,load}=useEmployee();const [selected,Q]=useState<Assessment|null>(null);
  if(!data)return <Loading error={error} load={load}/>;
  return <Screen key={selected?.id??'list'} refresh={selected?undefined:load} busy={busy}><Heading title="Competencies" subtitle="Self-assess your experience with assigned clinical skills."/>
    {error?<Message text={error}/>:null}
    {selected?<AssessmentForm key={selected.id+selected.version} record={selected} levels={data.skills.levels} declaration={data.skills.declaration} close={async()=>{Q(null);await load();}}/>:
      <>{data.skills.items.length===0?<Empty title="No competencies assigned" detail="Your assigned self-assessments will appear here."/>:null}
        {data.skills.items.map(a=><Card key={a.id}><Txt size={19} bold>{a.title}</Txt><Tag text={a.closedAt?'History':a.approvedAt?'Self-assessment reviewed':a.submittedAt?'Awaiting review':a.ratings.filter(r=>r>=0).length+' / '+a.ratings.length+' rated'} tone={a.approvedAt?'good':a.submittedAt?'warn':'neutral'}/><Txt muted>{a.expires?'Renew by '+a.expires.slice(0,10):'Rates your own clinical experience.'}</Txt><Btn secondary title={a.submittedAt?'View responses':'Continue assessment'} onPress={()=>Q(a)}/></Card>)}
      </>}
  </Screen>;
}
function AssessmentForm({record,levels,declaration,close}:{record:Assessment;levels:string[];declaration:string;close:()=>void}){
  const [ratings,R]=useState([...record.ratings]),[version,V]=useState(record.version),[section,S]=useState(0),[attest,A]=useState(false),[busy,B]=useState(false),[message,M]=useState('');
  const [saved,setSaved]=useState(record.ratings);
  const [confirm,setConfirm]=useState<'top'|'bottom'|null>(null);
  const back=(position:'top'|'bottom')=>{
    if(ratings.some((v,i)=>v!==saved[i])||attest)setConfirm(position);
    else close();
  };
  const readOnly=!!record.submittedAt||!!record.closedAt||record.revision!==1;
  const count=ratings.filter(v=>v>=0).length, current=record.sections[section];
  const offset=record.sections.slice(0,section).reduce((n,s)=>n+s.items.length,0);
  async function save(submit=false,next?:number){B(true);M('');setConfirm(null);try{const r=await employeeAction<{version:string}>({action:'skills',id:record.id,version,ratings,attest:submit});V(r.version);setSaved(ratings);if(submit){await close();return;}if(next!==undefined)S(next);M('Progress saved.');}catch(e){M(e instanceof Error?e.message:'Could not save.');}finally{B(false);}}
  if(!current)return <Card><Txt>No questions available. Contact Stat Workforce.</Txt><Btn secondary title="Back" onPress={close}/></Card>;
  const navigation=(position:'top'|'bottom')=>confirm===position?<Card><Txt bold>Leave without saving?</Txt>
    <Txt>Unsaved ratings and an unsubmitted attestation will be lost.</Txt>
    <Btn title="Keep editing" onPress={()=>setConfirm(null)}/>
    <Btn secondary title="Discard and go back" onPress={close}/></Card>:
    <Btn secondary title="‹  Back to competencies" disabled={busy} onPress={()=>back(position)}/>;
  return <>
    {navigation('top')}
    <Card><Txt bold size={20}>{record.title}</Txt><Txt muted>{count} of {ratings.length} rated</Txt><View style={{height:8,backgroundColor:'#e5ebef',borderRadius:6,overflow:'hidden'}}><View style={{height:8,backgroundColor:palette.teal,width:(100*count/Math.max(ratings.length,1)+'%') as `${number}%`}}/></View><Txt bold>Section {section+1} of {record.sections.length} · {current.title}</Txt></Card>
    {current.items.map((item,i)=><Card key={offset+i}><Txt bold>{item}</Txt>{levels.map((level,v)=><Pressable disabled={readOnly||busy||!!confirm} accessibilityRole="radio" accessibilityState={{checked:ratings[offset+i]===v,disabled:readOnly||busy}} key={v} onPress={()=>R(old=>old.map((n,k)=>k===offset+i?v:n))} style={{padding:10,borderRadius:9,borderWidth:1,borderColor:ratings[offset+i]===v?palette.teal:palette.line,backgroundColor:ratings[offset+i]===v?'#e4f3ec':'#fff'}}><Text style={{fontSize:13,color:palette.navy,fontWeight:ratings[offset+i]===v?'700':'400'}}>{v} · {level}</Text></Pressable>)}</Card>)}
    {message?<Message text={message}/>:null}
    <View style={s.row}>{section>0?<Btn secondary disabled={busy} title="Previous section" onPress={()=>readOnly?S(section-1):save(false,section-1)}/>:null}{section<record.sections.length-1?<Btn disabled={busy} title={readOnly?'Next section':'Save & next section'} onPress={()=>readOnly?S(section+1):save(false,section+1)}/>:null}</View>
    {!readOnly?<><Btn secondary disabled={busy} title="Save progress" onPress={()=>save()}/>{section===record.sections.length-1?<Card><Txt bold>Attestation</Txt><Txt>{declaration}</Txt><Pressable accessibilityRole="checkbox" accessibilityState={{checked:attest}} onPress={()=>A(!attest)} style={{padding:13,borderRadius:10,borderWidth:1,borderColor:attest?palette.teal:palette.line}}><Txt bold>{attest?'✓':'○'} I agree</Txt></Pressable><Btn title="Submit for review" disabled={busy||!attest||count!==ratings.length} onPress={()=>save(true)}/></Card>:null}</>:null}
    {navigation('bottom')}
  </>;
}
