import {File,Paths} from "expo-file-system";
import {Platform} from "react-native";

// Only dispose of app-owned scratch copies, never original library assets.
export function discardCache(uri?:string){
  if(!uri||Platform.OS==="web")return;
  try{
    const root=Paths.cache.uri.replace(/\/+$/,"")+"/";
    const file=new File(uri);
    if(file.uri.startsWith(root)&&file.exists)file.delete();
  }catch{/* OS cache eviction may already have removed the copy. */}
}
