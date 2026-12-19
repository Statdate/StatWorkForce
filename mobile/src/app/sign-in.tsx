import { useState } from 'react';
import { Image,KeyboardAvoidingView,Platform,View,Linking,ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/lib/auth-context';
import { palette,Txt,Field,Btn,Message } from '@/components/employee-ui';
export default function SignIn(){
  const {signIn}=useAuth();const [email,E]=useState(''),[password,P]=useState(''),[busy,B]=useState(false),[error,X]=useState('');
  async function submit(){B(true);X('');try{await signIn(email.trim(),password);}catch(e){X(e instanceof Error?e.message:'Could not sign in.');}finally{B(false);}}
  return <SafeAreaView style={{flex:1,backgroundColor:palette.light}}><KeyboardAvoidingView style={{flex:1}} behavior={Platform.OS==='ios'?'padding':undefined}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{flexGrow:1,justifyContent:'center',padding:24,maxWidth:480,width:'100%',alignSelf:'center',gap:20}}>
    <View style={{alignItems:'center',gap:10}}><Image source={require('../../assets/images/stat-workforce-logo.png')} resizeMode="contain" style={{width:220,height:110}}/><Txt size={28} bold>Work your way.</Txt><Txt muted>Sign in to your employee account.</Txt></View>
    <View style={{backgroundColor:'#fff',borderRadius:18,borderColor:palette.line,borderWidth:1,padding:20,gap:14}}>
      <Field label="Staff email" autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" value={email} onChangeText={E} placeholder="you@example.com"/>
      <Field label="Password" secureTextEntry autoCapitalize="none" autoComplete="current-password" value={password} onChangeText={P}/>
      {error?<Message text={error}/>:null}<Btn title={busy?'Signing in…':'Sign in'} disabled={busy||!email.includes('@')||!password} onPress={submit}/>
      <Btn secondary title="Forgot password?" onPress={()=>void Linking.openURL('https://statworkforce.com/login/recover-staff')}/>
    </View><Txt muted size={13}>New employee? Activate your account using your Stat Workforce invitation before signing in.</Txt>
  </ScrollView></KeyboardAvoidingView></SafeAreaView>;
}
