import { ExpirationCalendar,expirationLabel } from '@/components/expiration-calendar';
import {DocumentPreview} from "@/components/document-preview";
import {photoPDF,discardConverted} from "@/lib/credential-photo";
import {useLocalSearchParams} from "expo-router";
import { useEffect,useState,type ReactNode } from 'react';
import { Pressable,View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { Screen,Heading,Card,Txt,Btn,Field,Tag,Loading,useEmployee,Empty,Message,palette,s } from '@/components/employee-ui';
import { employeeCredential,CREDENTIAL_TYPE_OPTIONS,type EmployeeCredential } from '@/lib/api';

const types=[...CREDENTIAL_TYPE_OPTIONS.filter(t=>t.value!=='OTHER'),{value:'CAPA',label:'CAPA'},{value:'CPAN',label:'CPAN'},{value:'OTHER',label:'Other certification'}];
function Disclosure({label,expanded,toggle,children}:{label:string;expanded:boolean;toggle:()=>void;children:ReactNode}){
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{expanded}}
    onPress={toggle} style={{flexDirection:'row',alignItems:'center',minHeight:44,gap:10}}>
    <View style={{flex:1,gap:4}}>{children}</View>
    <View style={{width:30,height:30,borderRadius:15,backgroundColor:palette.light,alignItems:'center',justifyContent:'center'}}>
      <Txt bold size={18}>{expanded?'−':'+'}</Txt>
    </View>
  </Pressable>;
}
export default function Credentials(){
  const [opened,setOpened]=useState<string|null>(null);
  const [checklist,setChecklist]=useState(false);
  const {document,alert}=useLocalSearchParams<{document?:string;alert?:string}>();
  useEffect(()=>{if(document){setChecklist(true);setOpened(document);}},[document,alert]);
  const {data,error,busy,load}=useEmployee();const [editing,E]=useState<EmployeeCredential|'new'|null>(null),[message,M]=useState('');
  if(!data)return <Loading error={error} load={load}/>;
  const actionCount=data.checklist.filter(c=>c.tone!=='green').length;
  return <Screen key={editing?'form':'list'} refresh={editing?undefined:load} busy={busy}><Heading title="Credentials" subtitle="Upload licenses and certifications for agency review."/>
    {error||message?<Message text={error||message}/>:null}
    {editing?<CredentialForm records={data.credentials} editExisting={E} key={editing==='new'?'new':editing.id} record={editing==='new'?null:editing} close={async(msg)=>{E(null);if(msg)M(msg);await load();}}/>:<>
      <Card><Tag text={actionCount+' need review or action'} tone={actionCount?'warn':'good'}/><Txt muted size={13}>Only upload professional credential documents. Contact Stat Workforce for health, screening and identity records.</Txt><Btn title="Upload credential" onPress={()=>{M('');E('new');}}/></Card>
      {!data.credentials.length?<Empty title="No documents uploaded" detail="Add your nursing license, BLS, ACLS or other required certifications."/>:null}
      {data.credentials.map(c=>{
        const expanded=opened===c.id;
        const title=c.customName??types.find(t=>t.value===c.type)?.label??c.type;
        const status=c.reviewStatus==='verified'?'Agency reviewed':c.reviewStatus==='correction'?'Needs correction':'Pending agency review';
        const date=expirationLabel(c.expirationDate);
        return <Card key={c.id}>
          <Disclosure label={title+', expires '+date+', '+status} expanded={expanded}
            toggle={()=>setOpened(expanded?null:c.id)}>
            <View style={s.row}>
              <Txt bold size={17}>{title}</Txt>
              <Tag text={status} tone={c.reviewStatus==='verified'?'good':c.reviewStatus==='correction'?'bad':'warn'}/>
            </View>
            <Txt muted size={13}>Expires {date}</Txt>
          </Disclosure>
          {expanded?<>
            {c.issuingBody?<Txt>{c.issuingBody}</Txt>:null}
            {c.credentialNumber?<Txt>Number {c.credentialNumber}</Txt>:null}
            <Txt muted>{c.fileName??'No document attached'}</Txt>
            {c.fileName?<DocumentPreview id={c.id}/>:null}
            <Btn secondary title="Edit / replace document" onPress={()=>{M('');E(c);}}/>
          </>:null}
        </Card>;
      })}
      <Card>
        <Disclosure label={'Agency checklist, '+actionCount+' need attention'} expanded={checklist} toggle={()=>setChecklist(!checklist)}>
          <Txt bold size={17}>Agency checklist</Txt>
          <Txt muted size={13}>{actionCount} of {data.checklist.length} need attention</Txt>
        </Disclosure>
        {checklist?<Txt muted size={13}>Only the agency can verify health and background checks. Your assigned items appear here. Do not upload lab results.</Txt>:null}
        {checklist&&!data.checklist.some(c=>c.category===1)?<Txt muted>Occupational health · Awaiting agency requirements</Txt>:null}
        {checklist&&!data.checklist.some(c=>c.category===2)?<Txt muted>Background screening · Awaiting agency requirements</Txt>:null}
        {checklist?data.checklist.map((c,i)=><View key={c.name+i} style={{flexDirection:'row',alignItems:'center',gap:8,paddingVertical:6}}>
          <View style={{flex:1}}><Txt bold size={14}>{c.agency&&c.completed?"✓ ":""}{c.name}</Txt>{c.agency?<Txt muted size={12}>{c.completed?"Agency verified "+expirationLabel(c.completed):"Agency review needed"}{c.expires?" · Renew by "+expirationLabel(c.expires):""}</Txt>:null}</View>
          <Tag text={c.label} tone={c.tone==='green'?'good':c.tone==='red'?'bad':'warn'}/>
        </View>):null}
      </Card>
    </>}
  </Screen>;
}
function CredentialForm({record,records,editExisting,close}:{records:EmployeeCredential[];editExisting:(c:EmployeeCredential)=>void;record:EmployeeCredential|null;close:(msg?:string)=>void}){
  const available=types.filter(t=>t.value==='OTHER'||!records.some(c=>c.id!==record?.id&&c.type===t.value));
  const [type,T]=useState(record?.type??''),[name,N]=useState(record?.customName??''),[issuer,I]=useState(record?.issuingBody??''),[number,C]=useState(record?.credentialNumber??''),[expires,X]=useState(record?.expirationDate.slice(0,10)??''),[file,F]=useState<DocumentPicker.DocumentPickerAsset|null>(null),[busy,B]=useState(false),[error,E]=useState('');
  const normalized=(text:string)=>text.trim().replace(/\s+/g,' ').toUpperCase();
  const key=(kind:string,custom:string)=>{
    if(kind!=='OTHER')return kind;
    const label=normalized(custom);
    return types.find(t=>t.value!=='OTHER'&&[t.value,t.value.replaceAll('_',' '),normalized(t.label)].includes(label))?.value??'OTHER:'+label;
  };
  const existing=records.find(c=>c.id!==record?.id&&key(c.type,c.customName??'')===key(type,name));
  useEffect(()=>()=>{if(file)discardConverted(file.uri);},[file]);
  async function image(){
    B(true);E("");
    try{const a=await photoPDF();if(a)F(a);}
    catch{E("Could not convert this image. Choose a smaller photo or a PDF.");}
    finally{B(false);}
  }
  async function pick(){try{const result=await DocumentPicker.getDocumentAsync({type:'application/pdf',copyToCacheDirectory:true});if(!result.canceled){const a=result.assets[0];if(a.size&&a.size>10*1024*1024){discardConverted(a.uri);E('Choose a file up to 10 MB.');return;}F(a);E('');}}catch{E('Could not select document.');}}
  async function save(op='save'){
    if(busy||(!type&&op!=='delete')||(existing&&op!=='delete'))return;
    B(true);E('');try{const form=new FormData();form.set('op',op==='delete'?'delete':record?'edit':'create');if(record){form.set('id',record.id);form.set('version',record.updatedAt);}form.set('type',type);form.set('customName',name);form.set('issuingBody',issuer);form.set('credentialNumber',number);form.set('expirationDate',expires);
      await employeeCredential(form,op==='delete'?undefined:file??undefined);await close(op==='delete'?'Credential removed.':'Credential saved for agency review.');
    }catch(e){E(e instanceof Error?e.message:'Could not save.');}finally{B(false);}
  }
  const [confirm,D]=useState(false);
  const [showTypes,setShowTypes]=useState(!record);
  const [details,setDetails]=useState(false);
  const typeLabel=types.find(t=>t.value===type)?.label;
  return <Card>
    <Txt bold size={19}>{record?'Edit credential':'New credential'}</Txt>
    <Disclosure label={'Credential type, '+(typeLabel??'choose one')} expanded={showTypes} toggle={()=>setShowTypes(!showTypes)}>
      <Txt muted size={13}>Credential type</Txt>
      <Txt bold>{typeLabel??'Choose a type'}</Txt>
    </Disclosure>
    {showTypes?<>
      {records.length&&!record?<Txt muted size={13}>To renew a credential, expand its saved entry and choose Edit / replace document.</Txt>:null}
      <View style={s.row}>{available.map(t=><Pressable key={t.value} accessibilityRole="radio"
        accessibilityState={{checked:type===t.value}} onPress={()=>{T(t.value);setShowTypes(false);}}
        style={{borderRadius:9,padding:10,minHeight:44,justifyContent:'center',maxWidth:'100%',borderWidth:1,
          borderColor:type===t.value?palette.teal:palette.line,backgroundColor:type===t.value?'#e4f3ec':'white'}}>
        <Txt size={13} bold={type===t.value}>{t.label}</Txt>
      </Pressable>)}</View>
    </>:null}
    {type==='OTHER'?<Field label="Credential name" value={name} onChangeText={N}/>:null}{existing?<><Message text="This credential is already listed."/><Btn secondary title="Edit existing credential" onPress={()=>editExisting(existing)}/></>:null}
    <ExpirationCalendar value={expires} onChange={X}/>
    <Disclosure label="Credential details" expanded={details} toggle={()=>setDetails(!details)}>
      <Txt bold>Credential details</Txt>
      <Txt muted size={13}>{issuer||number?'Issuer or number saved in form':'Issuer and number (optional)'}</Txt>
    </Disclosure>
    {details?<>
      <Field label="Issuing organization" value={issuer} onChangeText={I}/>
      <Field label="Credential number" value={number} onChangeText={C}/>
    </>:null}
    <Txt bold>{record?.fileName?"Replace document":"Upload document"}</Txt>
    <Txt muted size={13}>PDF only, up to 10 MB. Photos are converted on your device.</Txt>
    <Btn secondary disabled={busy} title="Choose PDF file" onPress={pick}/>
    <Btn secondary disabled={busy} title="Choose photo and convert to PDF" onPress={image}/><Txt muted>{file?.name??record?.fileName??'No file selected'}</Txt>
    {error?<Message text={error}/>:null}<Btn title={busy?'Saving…':'Save credential'} disabled={busy||!type||!!existing||!/^\d{4}-\d{2}-\d{2}$/.test(expires)||(!record&&!file)||(type==='OTHER'&&!name.trim())} onPress={()=>save()}/>
    {record?<Btn secondary disabled={busy} title={confirm?'Confirm removal':'Remove credential'} onPress={()=>confirm?save('delete'):D(true)}/>:null}<Btn secondary disabled={busy} title="Cancel" onPress={()=>close()}/>
  </Card>;
}
