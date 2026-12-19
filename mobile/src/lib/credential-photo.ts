import * as Picker from "expo-image-picker";
import {ImageManipulator,SaveFormat} from "expo-image-manipulator";
import {File as LocalFile,Paths} from "expo-file-system";
import {PDFDocument} from "pdf-lib/dist/pdf-lib.esm.js";
import {toByteArray} from "base64-js";
import {Platform} from "react-native";

export async function photoPDF(){
  const selected=await Picker.launchImageLibraryAsync({mediaTypes:["images"],quality:1,exif:false});
  if(selected.canceled)return null;
  const asset=selected.assets[0];
  const context=ImageManipulator.manipulate(asset.uri);
  if(Math.max(asset.width,asset.height)>2400)context.resize(asset.width>asset.height?{width:2400}:{height:2400});
  const image=await context.renderAsync();
  const jpeg=await image.saveAsync({format:SaveFormat.JPEG,compress:0.88,base64:true});
  try{
    if(!jpeg.base64)throw Error("Image not readable");
    const pdf=await PDFDocument.create();
    const pic=await pdf.embedJpg(toByteArray(jpeg.base64));
    const page=pdf.addPage(pic.width>pic.height?[792,612]:[612,792]);
    const {width,height}=pic.scaleToFit(page.getWidth()-24,page.getHeight()-24);
    page.drawImage(pic,{width,height,x:(page.getWidth()-width)/2,y:(page.getHeight()-height)/2});
    const bytes=await pdf.save();
    if(bytes.length>10*1024*1024)throw Error("Too large");
    const info={lastModified:Date.now(),name:"credential.pdf",mimeType:"application/pdf",size:bytes.length};
    if(Platform.OS==="web")return {...info,uri:"",file:new File([new Uint8Array(bytes)],info.name,{type:info.mimeType})};
    const file=new LocalFile(Paths.cache,"staff-converted-"+Date.now()+".pdf");
    file.create();file.write(bytes);
    return {...info,uri:file.uri};
  }finally{
    if(Platform.OS!=="web"&&jpeg.uri.startsWith(Paths.cache.uri)){
      const tmp=new LocalFile(jpeg.uri);if(tmp.exists)tmp.delete();
    }
  }
}
export function discardConverted(uri:string){
  if(Platform.OS!=="web"&&uri.startsWith(Paths.cache.uri)&&uri.includes("/staff-converted-")){
    const tmp=new LocalFile(uri);if(tmp.exists)tmp.delete();
  }
}
