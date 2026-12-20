import {useEffect,useState} from "react";
import {AppState,Linking,Platform,Switch,View} from "react-native";
import {authenticateWithBiometrics,biometricLabel,isBiometricAvailable,isBiometricEnabled,setBiometricEnabled} from "@/lib/biometric";
import {Btn,Card,Message,Txt,palette} from "./employee-ui";

export function BiometricSetting(){
  const [label,setLabel]=useState(Platform.OS==="ios"?"Face ID or Touch ID":"Fingerprint or face unlock");
  const [enabled,setEnabled]=useState(false),[available,setAvailable]=useState<boolean|null>(null);
  const [busy,setBusy]=useState(false),[message,tell]=useState("");
  useEffect(()=>{
    if(Platform.OS==="web")return;
    let current=true;
    async function refresh(){
      try{
        const [method,ready]=await Promise.all([biometricLabel(),isBiometricAvailable()]);
        if(current){setLabel(method);setAvailable(ready);}
      }catch{if(current)setAvailable(false);}
    }
    void isBiometricEnabled().then(value=>{if(current)setEnabled(value);}).catch(()=>tell("Couldn’t read the app lock setting."));
    void refresh();
    const listener=AppState.addEventListener("change",state=>{if(state==="active")void refresh();});
    return ()=>{current=false;listener.remove();};
  },[]);
  if(Platform.OS==="web")return null;
  async function change(value:boolean){
    if(busy)return;
    setBusy(true);tell("");
    try{
      const confirmed=await authenticateWithBiometrics(value?"Enable app lock":"Disable app lock");
      if(!confirmed){tell("Verification canceled or unsuccessful. App lock unchanged.");return;}
      await setBiometricEnabled(value);
      setEnabled(value);
      tell(value?"App lock enabled on this device.":"App lock disabled on this device.");
    }catch{tell("Couldn’t save this setting. Please try again.");}
    finally{setBusy(false);}
  }
  return <Card>
    <View style={{flexDirection:"row",alignItems:"center",gap:10,minHeight:44}}>
      <View style={{flex:1}}><Txt bold size={18}>{label}</Txt></View>
      <Switch accessibilityLabel={"Unlock with "+label} value={enabled} disabled={busy||!available}
        trackColor={{true:palette.teal}} onValueChange={value=>void change(value)}/>
    </View>
    <Txt muted>Unlock a saved session when you open the app or return after a minute away. You can still sign in with your password.</Txt>
    {message?<Message text={message}/>:null}
    {available===false||message.startsWith("Verification")?<>
      <Txt muted>Check that {label} is set up on this device and allowed for Stat Workforce.</Txt>
      <Btn secondary title="Open device settings" onPress={()=>void Linking.openSettings().catch(()=>tell("Open your phone’s Settings app."))}/>
    </>:null}
  </Card>;
}
