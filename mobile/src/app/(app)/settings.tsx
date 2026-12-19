import { useEffect,useState } from 'react';
import { Linking,Switch,View } from 'react-native';
import { Screen,Heading,Card,Txt,Field,Btn,Loading,useEmployee,Message,palette,Tag,s } from '@/components/employee-ui';
import { employeeAction } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { registerForPushNotificationsAsync } from '@/lib/push-notifications';
export default function Profile(){
  const {signOut}=useAuth();const {data,error,busy,load}=useEmployee();
  const [firstName,F]=useState(''),[lastName,L]=useState(''),[phone,P]=useState(''),[pushRegistry,R]=useState(false),[pushTravel,T]=useState(false),[saving,S]=useState(false),[message,M]=useState('');
  useEffect(()=>{if(data){F(data.profile.firstName);L(data.profile.lastName);P(data.profile.phone??'');R(data.profile.pushRegistry);T(data.profile.pushTravel);}},[data]);
  if(!data)return <Loading error={error} load={load}/>;
  async function save(){S(true);try{await employeeAction({action:'profile',firstName,lastName,phone,pushRegistry,pushTravel});const ok=pushRegistry||pushTravel?await registerForPushNotificationsAsync(true):true;M(ok?'Profile saved.':'Profile saved. Push permissions or device setup need attention; use Enable device notifications.');await load();}catch(e){M(e instanceof Error?e.message:'Could not save.');}finally{S(false);}}
  return <Screen refresh={load} busy={busy}><Heading title="My profile" subtitle="Manage your contact information and job alerts."/>
    <Card><Txt size={18} bold>Contact information</Txt><Field label="First name" value={firstName} onChangeText={F}/><Field label="Last name" value={lastName} onChangeText={L}/><Field label="Phone number" value={phone} onChangeText={P} keyboardType="phone-pad"/><Txt muted size={13}>Account email</Txt><Txt bold>{data.profile.email}</Txt></Card>
    <Card><Txt bold size={18}>Role & specialties</Txt><Txt>{data.profile.nurseType}</Txt><View style={s.row}>{data.profile.specialties.map(t=><Tag key={t} text={t}/>)}</View><Txt muted size={13}>Contact the agency to update verified specialties.</Txt></Card>
    <Card><Txt bold size={18}>Push notifications</Txt>{[["Registry shifts",pushRegistry,R],["Travel contracts",pushTravel,T]].map(([label,value,set])=><View key={String(label)} style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><Txt>{String(label)}</Txt><Switch accessibilityLabel={String(label)} value={Boolean(value)} onValueChange={set as (b:boolean)=>void} trackColor={{true:palette.teal}}/></View>)}<Txt muted size={13}>Private assignment offers are also delivered when device notifications are enabled. Lock-screen messages do not show hospital or credential details.</Txt><Btn secondary title="Enable device notifications" onPress={async()=>M(await registerForPushNotificationsAsync(true)?'Device notifications enabled.':'Device permission or push setup is unavailable. Check device settings.')}/></Card>
    {message||error?<Message text={message||error}/>:null}<Btn title={saving?'Saving…':'Save changes'} disabled={saving||!firstName.trim()||!lastName.trim()} onPress={save}/>
    <Card><Txt bold size={18}>Support</Txt><Btn secondary title="Email Stat Workforce" onPress={()=>void Linking.openURL('mailto:support@statworkforce.com')}/><Btn secondary title="Privacy policy" onPress={()=>void Linking.openURL('https://statworkforce.com/privacy')}/><Btn secondary title="Sign out" onPress={()=>void signOut()}/></Card>
  </Screen>;
}
