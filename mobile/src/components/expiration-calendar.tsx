import { useState } from 'react';
import { Keyboard, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Btn, Txt, palette, s } from './employee-ui';

export function expirationLabel(iso:string) {
  const [year,month,day]=iso.slice(0,10).split('-');
  return iso ? month+'-'+day+'.'+year : 'MM-DD.YYYY';
}

export function ExpirationCalendar({value,onChange,label="Expiration date"}:{label?:string;value:string;onChange:(iso:string)=>void}) {
  const [month,setMonth]=useState<Date|null>(null);
  const close=()=>setMonth(null);
  const open=()=>{
    Keyboard.dismiss();
    const date=value?new Date(value+'T12:00:00'):new Date();
    setMonth(new Date(date.getFullYear(),date.getMonth(),1,12));
  };
  const year=month?.getFullYear()??0, index=month?.getMonth()??0;
  const offset=month?.getDay()??0;
  const days=new Date(year,index+1,0).getDate();
  const move=(delta:number)=>setMonth(new Date(year,index+delta,1,12));
  const arrow=(delta:number,label:string,symbol:string)=>(
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={()=>move(delta)}
      style={{minWidth:44,minHeight:44,alignItems:'center',justifyContent:'center'}}>
      <Text style={{fontSize:25,color:palette.teal}}>{symbol}</Text>
    </Pressable>
  );
  return <View style={{gap:5}}>
    <Txt bold size={13}>{label}</Txt>
    <Pressable accessibilityRole="button" accessibilityLabel={label+', '+expirationLabel(value)}
      onPress={open} style={[s.input,{flexDirection:'row',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap'}]}>
      <Txt muted={!value}>{expirationLabel(value)}</Txt><Text style={{color:palette.teal,fontWeight:'700'}}>Calendar</Text>
    </Pressable>
    {month?<Modal transparent animationType="fade" onRequestClose={close}>
      <SafeAreaView style={{flex:1,backgroundColor:'#071b30aa'}}>
        <ScrollView contentContainerStyle={{flexGrow:1,justifyContent:'center',alignItems:'center',padding:6}}>
          <View accessibilityViewIsModal style={[s.card,{width:'100%',maxWidth:410,padding:10,gap:6}]}>
            <Txt bold size={18}>{label}</Txt>
            <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}>
              {arrow(-12,'Previous year','«')}{arrow(-1,'Previous month','‹')}
              <Text accessibilityLiveRegion="polite" style={{color:palette.navy,fontSize:16,fontWeight:'700',textAlign:'center',flex:1}}>
                {month.toLocaleDateString('en-US',{month:'short',year:'numeric'})}
              </Text>
              {arrow(1,'Next month','›')}{arrow(12,'Next year','»')}
            </View>
            <View style={{flexDirection:'row'}}>
              {['Su','Mo','Tu','We','Th','Fr','Sa'].map(d=><Text key={d} style={{flex:1,textAlign:'center',color:palette.muted}}>{d}</Text>)}
            </View>
            {Array.from({length:Math.ceil((days+offset)/7)},(_,week)=>
              <View key={week} style={{flexDirection:'row'}}>
                {Array.from({length:7},(_,col)=>{
                  const day=week*7+col-offset+1;
                  if(day<1||day>days)return <View key={col} style={{flex:1}}/>;
                  const iso=[year,String(index+1).padStart(2,'0'),String(day).padStart(2,'0')].join('-');
                  const selected=iso===value;
                  return <Pressable key={col} accessibilityRole="button" accessibilityLabel={expirationLabel(iso)}
                    accessibilityState={{selected}} onPress={()=>{onChange(iso);close();}}
                    style={({pressed})=>({flex:1,minHeight:44,alignItems:'center',justifyContent:'center',borderRadius:12,
                      backgroundColor:selected?palette.teal:pressed?'#e4f3ec':'white'})}>
                    <Text style={{color:selected?'white':palette.navy,fontSize:16}}>{day}</Text>
                  </Pressable>;
                })}
              </View>)}
            <Btn secondary title="Cancel" onPress={close}/>
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>:null}
  </View>;
}
