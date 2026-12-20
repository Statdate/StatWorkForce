import {useCallback,useEffect,useRef,useState} from "react";
import {AppState,Linking,Platform,Switch,View} from "react-native";
import * as Notifications from "expo-notifications";
import Constants from "expo-constants";
import {getAdminSettings,updateAdminSettings,type AdminSettings} from "@/lib/api";
import {registeredDevice,changeAdminPush} from "@/lib/push-notifications";
import {isBiometricEnabled,isBiometricAvailable,authenticateWithBiometrics,setBiometricEnabled} from "@/lib/biometric";
import {Btn,Card,Field,Message,Tag,Txt,palette,s} from "./employee-ui";

function Toggle({label,value,disabled,onChange}:{label:string;value:boolean;disabled:boolean;onChange:(value:boolean)=>void}){
  return <View style={{flexDirection:"row",alignItems:"center",gap:10,minHeight:44}}>
    <View style={{flex:1}}><Txt bold>{label}</Txt></View>
    <Switch accessibilityLabel={label} value={value} disabled={disabled} onValueChange={onChange} trackColor={{true:palette.teal}}/>
  </View>;
}
export function AdminPreferences({compact,resize}:{compact:boolean;resize:(value:boolean)=>Promise<void>}){
  const [info,setInfo]=useState<AdminSettings>();
  const [draft,edit]=useState<Pick<AdminSettings,"firstName"|"lastName"|"phone">>();
  const [allowed,permit]=useState(false),[locked,lock]=useState(false);
  const [busy,working]=useState(false),[message,tell]=useState(""),[error,fail]=useState("");
  const sequence=useRef(0);
  const native=Platform.OS!=="web";
  const refresh=useCallback(async()=>{
    const n=++sequence.current;
    try{
      const [fresh,permission,biometric]=await Promise.all([
        getAdminSettings(await registeredDevice()),
        native?Notifications.getPermissionsAsync():null,isBiometricEnabled()
      ]);
      if(n!==sequence.current)return;
      setInfo(fresh);permit(!!permission?.granted);lock(biometric);fail("");
    }catch{if(n===sequence.current)fail("Couldn’t load settings. Check your connection and retry.");}
  },[native]);
  useEffect(()=>{
    void refresh();
    const listener=AppState.addEventListener("change",state=>{if(state==="active")void refresh();});
    return ()=>{sequence.current++;listener.remove();};
  },[refresh]);
  async function run(change:()=>Promise<void>,success:string){
    if(busy)return;
    working(true);tell("");
    try{await change();await refresh();tell(success);}
    catch(e){tell(e instanceof Error?e.message:"Could not save changes. Try again.");}
    finally{working(false);}
  }
  const active=!!(info?.enabled&&info.here&&allowed);
  const other=!!(info?.enabled&&!info.here);
  return <>
    <Txt bold size={22}>Admin settings</Txt>
    {error?<><Message text={error}/><Btn secondary title="Retry settings" onPress={()=>void refresh()}/></>:null}
    {message?<Message text={message}/>:null}
    {!info&&!error?<Txt muted>Loading settings…</Txt>:null}
    {info?<Card>
      <View style={s.row}><Txt bold size={18}>Notifications</Txt>
        <Tag text={!info.available?"Paused":active?"On":other?"Another device":"Off"} tone={active?"good":"neutral"}/></View>
      <Txt muted>Hospital requests and staffing updates. Lock-screen messages hide staffing details. Activity stays in Alerts.</Txt>
      {native?<Toggle label={other?"Move alerts to this phone":"Admin push alerts"} disabled={!info.available||busy} value={active}
        onChange={v=>void run(()=>changeAdminPush(v),v?"This phone is registered for admin alerts.":"Admin alerts turned off.")}/>:<Txt muted>Use the installed app for push alerts.</Txt>}
      {!info.available?<Message text="Admin push delivery is paused on the server."/>:null}
      {other?<Txt muted>Only one phone receives admin alerts at a time.</Txt>:null}
      {info.enabled&&!active?<Btn secondary title="Turn off admin push everywhere" disabled={busy} onPress={()=>void run(()=>changeAdminPush(false),"Admin push turned off.")}/>:null}
      {native?<Btn secondary title="Open device settings" onPress={()=>void Linking.openSettings().catch(()=>tell("Open Stat Workforce in device settings."))}/>:null}
    </Card>:null}
    {info?<Card>
      <Txt bold size={18}>My profile</Txt>
      {draft?<>
        <Field label="First name" autoCapitalize="words" maxLength={80} value={draft.firstName} onChangeText={firstName=>edit({...draft,firstName})}/>
        <Field label="Last name" autoCapitalize="words" maxLength={80} value={draft.lastName} onChangeText={lastName=>edit({...draft,lastName})}/>
        <Field label="Phone" keyboardType="phone-pad" maxLength={30} value={draft.phone} onChangeText={phone=>edit({...draft,phone})}/>
        <Btn title={busy?"Saving…":"Save profile"} disabled={busy||!draft.firstName.trim()||!draft.lastName.trim()} onPress={()=>void run(async()=>{
          await updateAdminSettings({action:"profile",...draft});edit(undefined);
        },"Profile saved.")}/>
        <Btn secondary title="Cancel" disabled={busy} onPress={()=>edit(undefined)}/>
      </>:<><Txt bold>{info.firstName} {info.lastName}</Txt><Txt>{info.phone||"No phone number saved"}</Txt>
        <Btn secondary title="Edit profile" onPress={()=>{tell("");edit({firstName:info.firstName,lastName:info.lastName,phone:info.phone});}}/></>}
      <Txt muted>Owner sign-in email · Read only</Txt><Txt>{info.email}</Txt>
    </Card>:null}
    <Card>
      <Txt bold size={18}>This device</Txt>
      <Toggle label="Compact text" value={compact} disabled={busy} onChange={v=>void run(()=>resize(v),"Text size saved.")}/>
      {native&&info?<><Toggle label="Biometric app lock" value={locked} disabled={busy} onChange={v=>void run(async()=>{
        if(!await isBiometricAvailable())throw new Error("Set up biometrics in device settings first.");
        if(!await authenticateWithBiometrics("Confirm app lock change"))throw new Error("App lock unchanged.");
        await setBiometricEnabled(v);lock(v);
      },v?"App lock enabled.":"App lock disabled.")}/>
      <Txt muted>Require authentication when reopening a saved session on this phone.</Txt></>:null}
      <Txt muted size={13}>Stat Workforce · {Constants.expoConfig?.version} {Platform.OS==="ios" && Constants.platform?.ios?.buildNumber?"("+Constants.platform.ios.buildNumber+")":""}</Txt>
    </Card>
  </>;
}
