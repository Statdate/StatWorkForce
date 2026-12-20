import { createContext, useContext, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { AppState, ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions,type TextInputProps } from 'react-native';
import { ApiError,getEmployeeData,type EmployeeData } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

export const CompactUI=createContext(false);
export const palette={navy:'#12293e',red:'#8b1020',teal:'#086b64',light:'#f5f7fa',line:'#dce3e9',muted:'#526579',white:'#fff'};
export function Txt({children,muted=false,bold=false,size=15}:{children:ReactNode;muted?:boolean;bold?:boolean;size?:number}){
  if(useContext(CompactUI))size=Math.max(12,size-(size>=18?3:2));
  return <Text style={{color:muted?palette.muted:palette.navy,fontSize:size,fontWeight:bold?'700':'400',lineHeight:size*1.42}}>{children}</Text>;
}
export function Heading({title,subtitle}:{title:string;subtitle?:string}){
  return <View style={{gap:4,marginBottom:5}}><Txt size={30} bold>{title}</Txt>{subtitle?<Txt muted>{subtitle}</Txt>:null}</View>;
}
export function Card({children}:{children:ReactNode}){return <View style={[s.card,useContext(CompactUI)&&{padding:12,gap:7,borderRadius:12}]}>{children}</View>;}
export function Btn({title,onPress,secondary=false,disabled=false}:{title:string;onPress:()=>void;secondary?:boolean;disabled?:boolean}){
  const compact=useContext(CompactUI);
  return <Pressable accessibilityRole="button" accessibilityState={{disabled}} disabled={disabled} onPress={onPress} style={[s.button,compact&&{minHeight:44,paddingVertical:8,paddingHorizontal:7},secondary&&s.secondary,disabled&&{opacity:.45}]}>
    <Text style={{color:secondary?palette.navy:'#fff',fontWeight:'700',fontSize:compact?13:15,textAlign:'center'}}>{title}</Text>
  </Pressable>;
}
export function Field({label,...props}:TextInputProps&{label:string}){
  return <View style={{gap:5}}><Txt bold size={13}>{label}</Txt><TextInput accessibilityLabel={label} placeholderTextColor="#8290a0" style={[s.input,useContext(CompactUI)&&{fontSize:14,minHeight:44,paddingVertical:8}]} {...props}/></View>;
}
export function Tag({text,tone="neutral"}:{text:string;tone?:"neutral"|"good"|"warn"|"bad"}){
  const colors={neutral:['#eef2f7','#30475d'],good:['#e1f3ec','#086b64'],warn:['#fff2d6','#805200'],bad:['#fae6e9','#8b1020']};
  return <View style={{alignSelf:'flex-start',maxWidth:'100%',flexShrink:1,paddingHorizontal:10,paddingVertical:5,borderRadius:9,backgroundColor:colors[tone][0]}}><Text style={{fontSize:12,fontWeight:'700',color:colors[tone][1]}}>{text}</Text></View>;
}
export function Screen({children,refresh,busy=false,scrollToTopKey}:{children:ReactNode;refresh?:()=>void;busy?:boolean;scrollToTopKey?:string|number}){
  const scrollRef=useRef<ScrollView>(null);
  useEffect(()=>{if(scrollToTopKey!==undefined)scrollRef.current?.scrollTo({y:0,animated:false});},[scrollToTopKey]);
  const {width,height}=useWindowDimensions();
  const insets=useSafeAreaInsets();
  const wide=width>=740&&width>height;
  const spacing=width<390?12:20;
  return <ScrollView ref={scrollRef} automaticallyAdjustKeyboardInsets style={{flex:1,backgroundColor:palette.light}}
    contentContainerStyle={[s.screen,useContext(CompactUI)&&{gap:10,paddingTop:8},{maxWidth:wide?880:700,paddingLeft:spacing+(wide?0:insets.left),paddingRight:spacing+insets.right,paddingBottom:30+(wide?insets.bottom:0)}]} keyboardShouldPersistTaps="handled" refreshControl={refresh?<RefreshControl refreshing={busy} onRefresh={refresh}/>:undefined}>{children}</ScrollView>;
}
export function Message({text}:{text:string}){return <Text accessibilityRole="alert" style={s.message}>{text}</Text>;}
export function Empty({title,detail}:{title:string;detail:string}){return <Card><Txt bold size={18}>{title}</Txt><Txt muted>{detail}</Txt></Card>;}
export function useSync(load:()=>Promise<void>,auto=true){
  useFocusEffect(useCallback(()=>{
    void load();
    if(!auto)return;
    const timer=setInterval(()=>{if(AppState.currentState==="active")void load();},30000);
    const sub=AppState.addEventListener("change",state=>{if(state==="active")void load();});
    return ()=>{clearInterval(timer);sub.remove();};
  },[load,auto]));
}
export function useEmployee(auto=false){
  const seq=useRef(0);
  const {signOut}=useAuth();const [data,setData]=useState<EmployeeData|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(true);
  const load=useCallback(async()=>{const id=++seq.current;setBusy(true);try{const fresh=await getEmployeeData();if(id!==seq.current)return;setData(fresh);setError('');}catch(e){if(id!==seq.current)return;if(e instanceof ApiError&&e.status===401){await signOut();return;}setError(e instanceof Error?e.message:'Could not load.');}finally{if(id===seq.current)setBusy(false);}},[signOut]);
  // Focus refresh; callers can refresh again after each mutation.
  useSync(load,auto);
  return {data,error,busy,load};
}
export function Loading({error,load}:{error:string;load:()=>void}){return <Screen>{error?<><Message text={error}/><Btn title="Try again" onPress={load}/></>:<ActivityIndicator color={palette.red} size="large"/>}</Screen>;}
export const s=StyleSheet.create({
  screen:{padding:20,paddingBottom:30,gap:14,maxWidth:700,width:'100%',alignSelf:'center'},
  card:{backgroundColor:palette.white,borderColor:palette.line,borderWidth:1,borderRadius:16,padding:16,gap:10},
  button:{minHeight:48,justifyContent:'center',paddingVertical:12,paddingHorizontal:14,borderRadius:10,backgroundColor:palette.red},
  secondary:{backgroundColor:palette.white,borderWidth:1,borderColor:palette.line},
  input:{backgroundColor:palette.white,borderWidth:1,borderColor:palette.line,borderRadius:10,paddingHorizontal:12,paddingVertical:12,minHeight:48,fontSize:16,color:palette.navy},
  message:{padding:12,backgroundColor:'#eef3f7',borderRadius:10,color:palette.navy,fontSize:14},
  row:{flexDirection:'row',gap:8,alignItems:'center',flexWrap:'wrap'},
});
