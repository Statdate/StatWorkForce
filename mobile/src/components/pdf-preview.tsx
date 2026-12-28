import {discardCache} from "@/lib/discard-cache";
import {useEffect,useState} from "react";
import {File,Paths} from "expo-file-system";
import {toByteArray} from "base64-js";
import Pdf from "react-native-pdf";
import {Message} from "./employee-ui";

export default function PdfPreview({uri}:{uri:string}){
  const [path,setPath]=useState(""),[error,fail]=useState(false);
  useEffect(()=>{
    const file=new File(Paths.cache,"staff-preview-"+Date.now()+".pdf");
    try{file.create();file.write(toByteArray(uri.split(",")[1]));setPath(file.uri);}
    catch{fail(true);}
    return ()=>{discardCache(file.uri);};
  },[uri]);
  if(error)return <Message text="Could not display this PDF."/>;
  return path?<Pdf source={{uri:path,cache:false}} trustAllCerts={false} onError={()=>fail(true)} style={{flex:1,width:"100%"}}/>:null;
}
