import { ExpirationCalendar,expirationLabel } from '@/components/expiration-calendar';
import { useState } from 'react';
import { Pressable,View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { Screen,Heading,Card,Txt,Btn,Field,Tag,Loading,useEmployee,Empty,Message,palette,s } from '@/components/employee-ui';
import { employeeCredential,CREDENTIAL_TYPE_OPTIONS,type EmployeeCredential } from '@/lib/api';

const types=[...CREDENTIAL_TYPE_OPTIONS.filter(t=>t.value!=='OTHER'),{value:'CAPA',label:'CAPA'},{value:'CPAN',label:'CPAN'},{value:'OTHER',label:'Other certification'}];
export default function Credentials(){
  const {data,error,busy,load}=useEmployee();const [editing,E]=useState<EmployeeCredential|'new'|null>(null),[message,M]=useState('');
  if(!data)return <Loading error={error} load={load}/>;
  const actionCount=data.checklist.filter(c=>c.tone!=='green').length;
  return <Screen refresh={editing?undefined:load} busy={busy}><Heading title="Credentials" subtitle="Upload licenses and certifications for agency review."/>
    {error||message?<Message text={error||message}/>:null}
    {editing?<CredentialForm records={data.credentials} editExisting={E} key={editing==='new'?'new':editing.id} record={editing==='new'?null:editing} close={async(msg)=>{E(null);if(msg)M(msg);await load();}}/>:<>
      <Card><Tag text={actionCount+' need review or action'} tone={actionCount?'warn':'good'}/><Txt muted size={13}>Only upload professional credential documents. Contact Stat Workforce for health, screening and identity records.</Txt><Btn title="Upload credential" onPress={()=>{M('');E('new');}}/></Card>
      {!data.credentials.length?<Empty title="No documents uploaded" detail="Add your nursing license, BLS, ACLS or other required certifications."/>:null}
      {data.credentials.map(c=><Card key={c.id}><View style={s.row}><Tag text={c.reviewStatus==='verified'?'Agency reviewed':c.reviewStatus==='correction'?'Needs correction':'Pending agency review'} tone={c.reviewStatus==='verified'?'good':c.reviewStatus==='correction'?'bad':'warn'}/></View><Txt bold size={18}>{c.customName??types.find(t=>t.value===c.type)?.label??c.type}</Txt>
        <Txt muted>Expires {expirationLabel(c.expirationDate)}</Txt><Txt>{c.fileName??'No document attached'}</Txt><Btn secondary title="Edit / replace document" onPress={()=>{M('');E(c);}}/></Card>)}
      <Txt bold size={19}>Agency checklist</Txt>{data.checklist.map((c,i)=><Card key={c.name+i}><View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8}}><View style={{flex:1}}><Txt bold size={14}>{c.name}</Txt></View><Tag text={c.label} tone={c.tone==='green'?'good':c.tone==='red'?'bad':'warn'}/></View></Card>)}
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
  async function pick(){try{const result=await DocumentPicker.getDocumentAsync({type:['application/pdf','image/jpeg','image/png','image/webp','image/heic','image/heif'],copyToCacheDirectory:true});if(!result.canceled){const a=result.assets[0];if(a.size&&a.size>10*1024*1024){E('Choose a file up to 10 MB.');return;}F(a);E('');}}catch{E('Could not select document.');}}
  async function save(op='save'){
    if(busy||(!type&&op!=='delete')||(existing&&op!=='delete'))return;
    B(true);E('');try{const form=new FormData();form.set('op',op==='delete'?'delete':record?'edit':'create');if(record){form.set('id',record.id);form.set('version',record.updatedAt);}form.set('type',type);form.set('customName',name);form.set('issuingBody',issuer);form.set('credentialNumber',number);form.set('expirationDate',expires);
      await employeeCredential(form,op==='delete'?undefined:file??undefined);await close(op==='delete'?'Credential removed.':'Credential saved for agency review.');
    }catch(e){E(e instanceof Error?e.message:'Could not save.');}finally{B(false);}
  }
  const [confirm,D]=useState(false);
  return <Card><Txt bold size={19}>{record?'Edit credential':'New credential'}</Txt><Txt bold size={13}>Credential type</Txt>{records.length&&!record?<Txt muted size={13}>For a renewal, choose Edit / replace document on the existing credential.</Txt>:null}<View style={s.row}>{available.map(t=><Pressable key={t.value} accessibilityRole="radio" accessibilityState={{checked:type===t.value}} onPress={()=>T(t.value)} style={{borderRadius:9,padding:10,borderWidth:1,borderColor:type===t.value?palette.teal:palette.line,backgroundColor:type===t.value?'#e4f3ec':'white'}}><Txt size={13} bold={type===t.value}>{t.label}</Txt></Pressable>)}</View>
    {type==='OTHER'?<Field label="Credential name" value={name} onChangeText={N}/>:null}{existing?<><Message text="This credential is already listed."/><Btn secondary title="Edit existing credential" onPress={()=>editExisting(existing)}/></>:null}<Field label="Issuing organization" value={issuer} onChangeText={I}/><Field label="Credential number" value={number} onChangeText={C}/><ExpirationCalendar value={expires} onChange={X}/>
    <Btn secondary title={file?'Change selected document':record?.fileName?'Replace document':'Select PDF or photo'} onPress={pick}/><Txt muted>{file?.name??record?.fileName??'No file selected'}</Txt>
    {error?<Message text={error}/>:null}<Btn title={busy?'Saving…':'Save credential'} disabled={busy||!type||!!existing||!/^\d{4}-\d{2}-\d{2}$/.test(expires)||(!record&&!file)||(type==='OTHER'&&!name.trim())} onPress={()=>save()}/>
    {record?<Btn secondary disabled={busy} title={confirm?'Confirm removal':'Remove credential'} onPress={()=>confirm?save('delete'):D(true)}/>:null}<Btn secondary disabled={busy} title="Cancel" onPress={()=>close()}/>
  </Card>;
}
