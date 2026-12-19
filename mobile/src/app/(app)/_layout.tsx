import { Tabs,router } from 'expo-router';
import { useEffect } from 'react';
import { Image,Platform,Text,useWindowDimensions,type ColorValue } from 'react-native';
import * as Notifications from 'expo-notifications';
import { palette } from '@/components/employee-ui';

export default function EmployeeTabs(){
  const {width,height}=useWindowDimensions();
  const compact=width<390;
  const wide=width>=740&&width>height;
  useEffect(()=>{
    if(Platform.OS==="web")return;
    const open=(response:Notifications.NotificationResponse)=>{
      const id=response.notification.request.content.data?.requestId;
      if(typeof id==="string")router.navigate({pathname:"/(app)",params:{job:id}});
      else router.navigate("/(app)/notifications");
      Notifications.clearLastNotificationResponse();
    };
    const sub=Notifications.addNotificationResponseReceivedListener(open);
    const last=Notifications.getLastNotificationResponse();if(last)open(last);
    return ()=>sub.remove();
  },[]);
  const opts=(title:string,icon:string)=>({title,tabBarIcon:({color}:{color:ColorValue})=><Text style={{color,fontSize:22,fontWeight:'700'}}>{icon}</Text>});
  return <Tabs screenOptions={{tabBarPosition:wide?'left':'bottom',tabBarLabelPosition:wide?'beside-icon':'below-icon',headerTitleAlign:'center',headerTitle:()=> <Image source={require('../../../assets/images/stat-workforce-logo.png')} resizeMode="contain" style={{width:138,height:height<480?32:42,transform:[{translateY:4}]}}/>,headerShadowVisible:false,headerStyle:{backgroundColor:'#fff'},tabBarActiveTintColor:palette.red,tabBarInactiveTintColor:palette.muted,tabBarLabelStyle:{fontSize:11,fontWeight:'600'},tabBarStyle:{...(wide?{width:188}:{}),borderTopColor:palette.line,backgroundColor:'#fff'}}}>
    <Tabs.Screen name="index" options={opts("Work","▣")}/>
    <Tabs.Screen name="credentials" options={opts(compact?"Docs":"Credentials","▤")}/>
    <Tabs.Screen name="skills" options={opts("Skills","✓")}/>
    <Tabs.Screen name="notifications" options={opts("Alerts","◉")}/>
    <Tabs.Screen name="settings" options={opts("Profile","◎")}/>
  </Tabs>;
}
