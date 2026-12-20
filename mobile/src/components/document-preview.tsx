import {useState} from "react";
import {Modal,Image,ActivityIndicator} from "react-native";
import {SafeAreaView} from "react-native-safe-area-context";
import {getCredentialFileDataUri} from "@/lib/api";
import {Btn,Message} from "./employee-ui";
import PdfPreview from "./pdf-preview";

export function DocumentPreview({id,source}:{id:string;source?:"document"|"receipt"}){
  const [visible,toggle]=useState(false),[uri,set]=useState(""),[error,fail]=useState("");
  function close(){toggle(false);set("");}
  async function open(){
    fail("");toggle(true);
    try{set(await getCredentialFileDataUri(id,source));}
    catch{fail("Unable to open this document. Refresh and try again.");}
  }
  return <><Btn secondary title="Preview document" onPress={open}/>
    {visible?<Modal visible onRequestClose={close}>
      <SafeAreaView style={{flex:1,padding:12,gap:12,backgroundColor:"#fff"}}>
        <Btn title="Close preview" secondary onPress={close}/>
        {error?<Message text={error}/>:!uri?<ActivityIndicator/>:uri.startsWith("data:application/pdf")?<PdfPreview uri={uri}/>:<Image source={{uri}} style={{flex:1}} resizeMode="contain" onError={()=>fail("Image preview unavailable.")}/>}
      </SafeAreaView>
    </Modal>:null}</>;
}
