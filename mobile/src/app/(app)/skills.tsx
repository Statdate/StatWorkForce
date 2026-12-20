import {useState} from 'react';
import {Pressable,Text,View} from 'react-native';
import {useEmployee,Loading,Screen,Heading,Card,Txt,Btn,Tag,Message,Empty,Field,palette,s} from '@/components/employee-ui';
import {employeeAction,type Assessment,type SupplementalField} from '@/lib/api';
import {questionnaireCategories,startingCategory,normalizeDetails,detailError} from '@/lib/skills-form';

export default function Skills(){
  const {data,busy,error,load}=useEmployee();
  const [selected,Q]=useState<Assessment|null>(null);
  if(!data)return <Loading error={error} load={load}/>;
  if(selected)return <AssessmentForm key={selected.id+selected.version} record={selected} levels={data.skills.levels} declaration={data.skills.declaration} close={async()=>{Q(null);await load();}}/>;
  return <Screen refresh={load} busy={busy}>
    <Heading title="Competencies" subtitle="Complete the clinical skills checklists assigned to you."/>
    {error?<Message text={error}/>:null}
    {data.skills.items.length===0?<Empty title="No competencies assigned" detail="Your assigned self-assessments will appear here."/>:null}
    {data.skills.items.map(a=>{
      const ratings=a.questionnaire?.ratings??a.ratings;
      const total=a.questionnaire?.supplementalFields.length??0;
      const completed=Object.keys(a.questionnaire?.supplementalResponses??{}).length;
      return <Card key={a.id}>
        <Txt size={19} bold>{a.title}</Txt>
        <Tag text={a.closedAt?'History':a.approvedAt?'Self-assessment reviewed':a.submittedAt?'Awaiting review':ratings.filter(r=>r>=0).length+' / '+ratings.length+' rated'} tone={a.approvedAt?'good':a.submittedAt?'warn':'neutral'}/>
        {total>0?<Txt muted size={13}>{completed} / {total} optional profile responses</Txt>:null}
        {a.expires?<Txt muted size={13}>Renew by {a.expires.slice(0,10)}</Txt>:null}
        <Btn secondary title={a.submittedAt||a.closedAt?'View responses':'Continue assessment'} onPress={()=>Q(a)}/>
      </Card>;
    })}
  </Screen>;
}

function AssessmentForm({record,levels,declaration,close}:{record:Assessment;levels:string[];declaration:string;close:()=>void}){
  const questionnaire=record.questionnaire;
  const groups=questionnaireCategories(record);
  const options=questionnaire?.options??levels.map((label,value)=>({label,value}));
  const [ratings,R]=useState(()=>[...(questionnaire?.ratings??record.ratings)]);
  const [details,D]=useState<Record<string,string>>(()=>({...questionnaire?.supplementalResponses}));
  const [saved,setSaved]=useState(()=>({ratings:[...ratings],details:{...details}}));
  const [version,V]=useState(record.version);
  const [section,S]=useState(()=>record.submittedAt||record.closedAt?0:startingCategory(groups,ratings));
  const [attest,A]=useState(false),[busy,B]=useState(false),[message,M]=useState('');
  const [confirm,setConfirm]=useState<'top'|'bottom'|null>(null);
  const [showCategories,setShowCategories]=useState(false);
  const readOnly=!!record.submittedAt||!!record.closedAt||!!record.approvedAt||(!questionnaire&&record.revision!==1);
  const validCount=ratings.filter(v=>options.some(o=>o.value===v)).length;
  const current=groups[section];
  const totalDetails=questionnaire?.supplementalFields.length??0;
  const filledDetails=Object.keys(normalizeDetails(details)).length;
  const dirty=ratings.some((v,i)=>v!==saved.ratings[i])||[...new Set([...Object.keys(details),...Object.keys(saved.details)])].some(k=>(details[k]??'')!==(saved.details[k]??''));
  const back=(position:'top'|'bottom')=>{
    if(dirty||attest)setConfirm(position);else close();
  };
  async function save(submit=false,next?:number){
    const fields=questionnaire?.supplementalFields??[];
    const error=detailError(fields,details);
    if(error){M(error);return;}
    B(true);M('');setConfirm(null);
    try{
      const cleaned=normalizeDetails(details);
      const body={action:'skills',id:record.id,version,ratings,attest:submit,
        ...(questionnaire?{ratingProtocol:'canonical',questionnaireRevision:questionnaire.revision,
          ...(fields.length?{pacuDetails:cleaned}:{})}:{})};
      const result=await employeeAction<{version:string}>(body);
      V(result.version);D(cleaned);setSaved({ratings:[...ratings],details:cleaned});
      if(submit){await close();return;}
      if(next!==undefined){S(next);setShowCategories(false);}
      M('Progress saved.');
    }catch(e){M(e instanceof Error?e.message:'Could not save.');}
    finally{B(false);}
  }
  function go(next:number){
    if(next===section){setShowCategories(false);return;}
    if(readOnly||!dirty){S(next);setShowCategories(false);M('');}
    else void save(false,next);
  }
  function changeDetail(key:string,value:string){
    D(old=>({...old,[key]:value}));A(false);
  }
  const disabled=readOnly||busy||!!confirm;
  function detailInput(f:SupplementalField){
    const value=details[f.key]??'';
    return <View key={f.key} style={{gap:5,paddingVertical:7,borderBottomWidth:1,borderBottomColor:palette.line}}>
      <Txt bold size={14}>{f.label}</Txt>
      {readOnly?<Txt muted>{value?(f.kind==='yesno'?(value==='yes'?'Yes':'No'):f.kind==='years'?value+' years':value):'Not provided'}</Txt>:
        f.kind==='yesno'?<View style={s.row}>{['yes','no',''].map(v=><Choice key={v} label={v==='yes'?'Yes':v==='no'?'No':'Not provided'} selected={value===v} disabled={disabled} onPress={()=>changeDetail(f.key,v)}/>)}</View>:
          <Field label={f.kind==='years'?'Years of experience':'Response'} value={value} editable={!disabled} maxLength={f.kind==='years'?5:160} keyboardType={f.kind==='years'?'decimal-pad':'default'} placeholder={f.kind==='years'?'e.g. 3.5':'Optional'} onChangeText={v=>changeDetail(f.key,v)}/>}
    </View>;
  }
  const navigation=(position:'top'|'bottom')=>confirm===position?<Card>
    <Txt bold>Leave without saving?</Txt><Txt>Unsaved ratings, optional responses and attestation will be lost.</Txt>
    <Btn title="Keep editing" onPress={()=>setConfirm(null)}/><Btn secondary title="Discard and go back" onPress={close}/>
  </Card>:<Btn secondary title="‹ Back to competencies" disabled={busy} onPress={()=>back(position)}/>;
  if(!current)return <Screen><Card><Txt>No questions available. Contact Stat Workforce.</Txt><Btn secondary title="Back" onPress={close}/></Card></Screen>;
  const totalPercent=100*validCount/Math.max(ratings.length,1);
  return <Screen scrollToTopKey={section}>
    {navigation('top')}
    <Card>
      <Txt bold size={20}>{record.title}</Txt>
      {readOnly?<Tag text={record.closedAt?'History':record.approvedAt?'Reviewed':record.submittedAt?'Submitted':'Read only'}/>:null}
      <Txt muted>{validCount} of {ratings.length} rated{totalDetails?' · '+filledDetails+' / '+totalDetails+' optional responses':''}</Txt>
      <View style={{height:8,backgroundColor:'#e5ebef',borderRadius:6,overflow:'hidden'}}><View style={{height:8,backgroundColor:palette.teal,width:(totalPercent+'%') as `${number}%`}}/></View>
      <Btn secondary disabled={busy||!!confirm} title={(showCategories?'Hide':'Choose')+' categories ('+groups.length+')'} onPress={()=>setShowCategories(v=>!v)}/>
      {showCategories?groups.map((group,i)=>{
        const rated=group.questions.filter(q=>options.some(o=>o.value===ratings[q.index])).length;
        const answered=group.supplemental.filter(f=>(details[f.key]??'').trim()).length;
        return <Pressable key={group.title} accessibilityRole="button" accessibilityState={{selected:i===section,disabled:busy||!!confirm}} disabled={busy||!!confirm} onPress={()=>go(i)}
          style={{paddingVertical:9,paddingHorizontal:8,borderRadius:8,backgroundColor:i===section?'#e4f3ec':'#f5f7fa',gap:2}}>
          <Txt bold size={14}>{group.title}</Txt><Txt muted size={12}>{group.questions.length?rated+'/'+group.questions.length+' rated':''}{group.questions.length&&group.supplemental.length?' · ':''}{group.supplemental.length?answered+'/'+group.supplemental.length+' optional':''}</Txt>
        </Pressable>;
      }):null}
      <Txt bold>Category {section+1} of {groups.length} · {current.title}</Txt>
    </Card>
    {message?<Message text={message}/>:null}
    {current.questions.length>0?<Card>
      <Txt bold size={14}>Rating scale</Txt>
      {options.map(o=><Txt key={o.value} size={12} muted>{o.value} · {o.label}</Txt>)}
    </Card>:null}
    {current.questions.length>0?<Card>
      {current.questions.map(q=><View key={q.index} style={{gap:6,paddingVertical:9,borderBottomWidth:1,borderBottomColor:palette.line}}>
        <Txt bold size={14}>{q.label}</Txt>
        <View style={s.row}>
          {options.map(o=><Choice key={o.value} label={String(o.value)} accessibilityLabel={q.label+': '+o.value+' · '+o.label} selected={ratings[q.index]===o.value} disabled={disabled} onPress={()=>{R(old=>old.map((v,i)=>i===q.index?o.value:v));A(false);}}/>)}
        </View>
        <Txt muted size={12}>{options.find(o=>o.value===ratings[q.index])?.label??'Not rated'}</Txt>
      </View>)}
    </Card>:null}
    {current.supplemental.length>0?<Card>
      <Txt bold>Additional experience & qualifications</Txt>
      <Txt muted size={13}>Optional self-reported information. Certification responses do not verify your credentials.</Txt>
      {current.supplemental.map(detailInput)}
    </Card>:null}
    <View style={s.row}>
      {section>0?<Btn secondary disabled={busy||!!confirm} title="Previous category" onPress={()=>go(section-1)}/>:null}
      {section<groups.length-1?<Btn disabled={busy||!!confirm} title={readOnly||!dirty?'Next category':'Save & next'} onPress={()=>go(section+1)}/>:null}
    </View>
    {!readOnly?<>
      <Btn secondary disabled={busy||!!confirm} title="Save progress" onPress={()=>void save()}/>
      {section===groups.length-1?<Card>
        <Txt bold>Attestation</Txt><Txt>{declaration}</Txt>
        {validCount!==ratings.length?<Txt muted size={13}>Rate every clinical competency before submitting. Supplemental responses are optional.</Txt>:null}
        <Pressable accessibilityRole="checkbox" accessibilityState={{checked:attest,disabled:busy||!!confirm}} disabled={busy||!!confirm} onPress={()=>A(!attest)} style={{padding:13,borderRadius:10,borderWidth:1,borderColor:attest?palette.teal:palette.line}}><Txt bold>{attest?'✓':'○'} I agree</Txt></Pressable>
        <Btn title="Submit for review" disabled={busy||!!confirm||!attest||validCount!==ratings.length} onPress={()=>void save(true)}/>
      </Card>:null}
    </>:null}
    {message?<Txt size={13} muted>{message}</Txt>:null}
    {navigation('bottom')}
  </Screen>;
}

function Choice({label,accessibilityLabel,selected,disabled,onPress}:{label:string;accessibilityLabel?:string;selected:boolean;disabled:boolean;onPress:()=>void}){
  return <Pressable accessibilityRole="radio" accessibilityLabel={accessibilityLabel??label} accessibilityState={{checked:selected,disabled}} disabled={disabled} onPress={onPress}
    style={{minWidth:44,minHeight:44,paddingHorizontal:10,alignItems:'center',justifyContent:'center',borderRadius:8,borderWidth:1,borderColor:selected?palette.teal:palette.line,backgroundColor:selected?'#e4f3ec':'#fff'}}>
    <Text style={{fontSize:14,color:palette.navy,fontWeight:selected?'700':'400'}}>{label}</Text>
  </Pressable>;
}
