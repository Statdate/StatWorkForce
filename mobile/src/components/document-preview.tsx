import {useEffect,useRef,useState} from "react";
import {AppState,Modal,Image,ActivityIndicator} from "react-native";
import {SafeAreaView} from "react-native-safe-area-context";
import {getCredentialFileDataUri} from "@/lib/api";
import {Btn,Message} from "./employee-ui";
import PdfPreview from "./pdf-preview";

export function DocumentPreview({id,source}:{id:string;source?:"document"|"receipt"}){
  const [visible,toggle]=useState(false),[uri,set]=useState(""),[error,fail]=useState("");
  const pending=useRef(0);
  function close(){pending.current++;toggle(false);set("");fail("");}
  useEffect(()=>{
    if(!visible)return;
    const subscription=AppState.addEventListener("change",state=>{if(state!=="active")close();});
    return ()=>{subscription.remove();pending.current++;};
  },[visible]);
  async function open(){
    const token=++pending.current;
    fail("");toggle(true);
    try{const data=await getCredentialFileDataUri(id,source);if(token===pending.current)set(data);}
    catch{if(token===pending.current)fail("Unable to open this document. Refresh and try again.");}
  }
  return <><Btn secondary title="Preview document" onPress={open}/>
    {visible?<Modal visible onRequestClose={close}>
      <SafeAreaView style={{flex:1,padding:12,gap:12,backgroundColor:"#fff"}}>
        <Btn title="Close preview" secondary onPress={close}/>
        {error?<Message text={error}/>:!uri?<ActivityIndicator/>:uri.startsWith("data:application/pdf")?<PdfPreview uri={uri}/>:<Image source={{uri}} style={{flex:1}} resizeMode="contain" onError={()=>fail("Image preview unavailable.")}/>}
      </SafeAreaView>
    </Modal>:null}</>;
}
