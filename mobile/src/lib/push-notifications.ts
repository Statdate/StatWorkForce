import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { employeePush } from '@/lib/api';
import { getItem,setItem,deleteItem } from '@/lib/storage';
const KEY="swf_employee_push";
export async function registerForPushNotificationsAsync(requestPermission=false):Promise<boolean>{
  if(Platform.OS==="web")return false;
  const projectId=Constants.expoConfig?.extra?.eas?.projectId;
  if(!projectId)return false;
  try{
    if(Platform.OS==="android")await Notifications.setNotificationChannelAsync("jobs",{name:"Stat Workforce assignments",importance:Notifications.AndroidImportance.HIGH});
    let {status}=await Notifications.getPermissionsAsync();
    if(status!=="granted"&&requestPermission)({status}=await Notifications.requestPermissionsAsync());
    if(status!=="granted")return false;
    const {data:token}=await Notifications.getExpoPushTokenAsync({projectId});
    await employeePush(token);await setItem(KEY,token);
    return true;
  }catch{return false;}
}
export async function unregisterEmployeePush(){
  const token=await getItem(KEY);
  if(token){await employeePush(token,true);await deleteItem(KEY);}
}
if(Platform.OS!=="web")Notifications.setNotificationHandler({handleNotification:async()=>({shouldShowBanner:true,shouldShowList:true,shouldPlaySound:true,shouldSetBadge:false})});
