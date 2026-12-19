import { Tabs,router } from 'expo-router';
import { useEffect } from 'react';
import { Image,Platform,Text,type ColorValue } from 'react-native';
import * as Notifications from 'expo-notifications';
import { palette } from '@/components/employee-ui';

export default function EmployeeTabs(){
  useEffect(()=>{
    if(Platform.OS==="web")return;
    const open=()=>router.navigate("/(app)");
    const sub=Notifications.addNotificationResponseReceivedListener(open);
    if(Notifications.getLastNotificationResponse())open();
    return ()=>sub.remove();
  },[]);
  const opts=(title:string,icon:string)=>({title,tabBarIcon:({color}:{color:ColorValue})=><Text style={{color,fontSize:22,fontWeight:'700'}}>{icon}</Text>});
  return <Tabs screenOptions={{headerTitle:()=> <Image source={require('../../../assets/images/stat-workforce-logo.png')} resizeMode="contain" style={{width:138,height:48}}/>,headerShadowVisible:false,headerStyle:{backgroundColor:'#fff'},tabBarActiveTintColor:palette.red,tabBarInactiveTintColor:palette.muted,tabBarLabelStyle:{fontSize:11,fontWeight:'600'},tabBarStyle:{borderTopColor:palette.line,backgroundColor:'#fff'}}}>
    <Tabs.Screen name="index" options={opts("Work","▣")}/>
    <Tabs.Screen name="credentials" options={opts("Credentials","▤")}/>
    <Tabs.Screen name="skills" options={opts("Skills","✓")}/>
    <Tabs.Screen name="notifications" options={opts("Alerts","◉")}/>
    <Tabs.Screen name="settings" options={opts("Profile","◎")}/>
  </Tabs>;
}
