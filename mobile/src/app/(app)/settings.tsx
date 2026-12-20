import {BiometricSetting} from "@/components/biometric-setting";
import { useEffect,useState } from 'react';
import { Linking,Switch,View } from 'react-native';
import { Screen,Heading,Card,Txt,Field,Btn,Loading,useEmployee,Message,palette,Tag,s } from '@/components/employee-ui';
import { workspace,employeeAction } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { registerForPushNotificationsAsync } from '@/lib/push-notifications';
export default function Profile(){
  const {signOut}=useAuth();const {data,error,busy,load}=useEmployee();
  const [specialties,select]=useState<{original:string[];selected:string[]}|null>(null);
  const [phone,P]=useState(''),[pushRegistry,R]=useState(false),[pushTravel,T]=useState(false),[saving,S]=useState(false),[message,M]=useState('');
  useEffect(()=>{if(data){P(data.profile.phone??'');R(data.profile.pushRegistry);T(data.profile.pushTravel);}},[data]);
  if(!data)return <Loading error={error} load={load}/>;
  async function save(){S(true);try{await employeeAction({action:'profile',phone,pushRegistry,pushTravel});const ok=pushRegistry||pushTravel?await registerForPushNotificationsAsync(true):true;M(ok?'Profile saved.':'Profile saved. Push permissions or device setup need attention; use Enable device notifications.');await load();}catch(e){M(e instanceof Error?e.message:'Could not save.');}finally{S(false);}}
  return <Screen refresh={load} busy={busy}><Heading title="My profile" subtitle="Manage your contact information and job alerts."/>
    <BiometricSetting/>
    <Card><Txt size={18} bold>Contact information</Txt><Txt bold>{data.profile.firstName} {data.profile.lastName}</Txt><Txt muted size={13}>Contact the agency for name changes.</Txt><Field label="Phone number" value={phone} onChangeText={P} keyboardType="phone-pad"/><Txt muted size={13}>Account email</Txt><Txt bold>{data.profile.email}</Txt></Card>
    <Card><Txt bold size={18}>Role & specialties</Txt><Txt>{data.profile.nurseType}</Txt><View style={s.row}>{data.profile.specialties.map(t=><Tag key={t} text={t}/>)}</View>{data.services?.length?specialties?<>
      <Txt muted size={13}>Updates job matches and adds applicable checklists. Confirmed shifts stay in place. Credentials require agency review.</Txt>
      {data.services.map(name=>{
        const checked=specialties.selected.includes(name);
        return <Btn key={name} disabled={saving} secondary={!checked} title={(checked?"✓ ":"")+name} onPress={()=>select({...specialties,selected:checked?specialties.selected.filter(v=>v!==name):[...specialties.selected,name]})}/>;
      })}
      <Btn title="Save specialties" disabled={saving||!specialties.selected.length} onPress={async()=>{
        S(true);
        try{const r=await workspace({action:"specialties",...specialties});select(null);M(r.message);await load();}
        catch(e){M(e instanceof Error?e.message:"Refresh and retry.");}finally{S(false);}
      }}/>
      <Btn secondary title="Cancel" disabled={saving} onPress={()=>select(null)}/>
    </>:<Btn secondary title="Edit specialties" onPress={()=>select({original:data.profile.specialties,selected:data.profile.specialties})}/>:null}</Card>
    <Card><Txt bold size={18}>Push notifications</Txt>{[["Registry shifts",pushRegistry,R],["Travel contracts",pushTravel,T]].map(([label,value,set])=><View key={String(label)} style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><Txt>{String(label)}</Txt><Switch accessibilityLabel={String(label)} value={Boolean(value)} onValueChange={set as (b:boolean)=>void} trackColor={{true:palette.teal}}/></View>)}<Txt muted size={13}>Private assignment offers are also delivered when device notifications are enabled. Lock-screen messages do not show hospital or credential details.</Txt><Btn secondary title="Enable device notifications" onPress={async()=>M(await registerForPushNotificationsAsync(true)?'Device notifications enabled.':'Device permission or push setup is unavailable. Check device settings.')}/></Card>
    {message||error?<Message text={message||error}/>:null}<Btn title={saving?'Saving…':'Save changes'} disabled={saving} onPress={save}/>
    <Card><Txt bold size={18}>Support</Txt><Btn secondary title="Email Stat Workforce" onPress={()=>void Linking.openURL('mailto:support@statworkforce.com')}/><Btn secondary title="Privacy policy" onPress={()=>void Linking.openURL('https://statworkforce.com/privacy')}/><Btn secondary title="Sign out" onPress={()=>void signOut()}/></Card>
  </Screen>;
}
