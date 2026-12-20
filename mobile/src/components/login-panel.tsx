import {useEffect,useRef,useState} from 'react';
import {AppState,Image,KeyboardAvoidingView,Platform,View,Linking,ScrollView,Switch} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useAuth} from '@/lib/auth-context';
import {biometricLabel,isBiometricAvailable,isBiometricEnabled} from '@/lib/biometric';
import {palette,Txt,Field,Btn,Message} from './employee-ui';

export function LoginPanel(){
  const {signIn,signOut,unlock,isLocked}=useAuth();
  const [email,setEmail]=useState(''),[password,setPassword]=useState('');
  const [busy,setBusy]=useState(false),[error,report]=useState('');
  const [method,setMethod]=useState(''),[available,setAvailable]=useState(false);
  const [enabled,setEnabled]=useState(false),[setup,setSetup]=useState(false);
  const pending=useRef(false);

  useEffect(()=>{
    if(Platform.OS==='web')return;
    let active=true;
    async function refresh(){
      try{
        const [label,ready,saved]=await Promise.all([biometricLabel(),isBiometricAvailable(),isBiometricEnabled()]);
        if(!active)return;
        setMethod(label);
        setAvailable(ready);
        setEnabled(saved);
        if(!ready||saved)setSetup(false);
      }catch{if(active){setAvailable(false);setSetup(false);}}
    }
    void refresh();
    const sub=AppState.addEventListener('change',state=>{if(state==='active')void refresh();});
    return ()=>{active=false;sub.remove();};
  },[]);

  async function run(action:()=>Promise<void>){
    if(pending.current)return;
    pending.current=true;
    setBusy(true);
    report('');
    try{await action();}
    catch(e){report(e instanceof Error?e.message:'Could not sign in. Please try again.');}
    finally{pending.current=false;setBusy(false);}
  }
  function resume(){
    void run(async()=>{
      if(!await unlock())report('Verification unsuccessful. Try again or use your password.');
    });
  }
  const prompted=useRef(false);
  useEffect(()=>{
    if(isLocked&&available&&!prompted.current){
      prompted.current=true;
      resume();
    }
  });

  return <SafeAreaView style={{flex:1,backgroundColor:palette.light}}>
    <KeyboardAvoidingView style={{flex:1}} behavior={Platform.OS==='ios'?'padding':undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{flexGrow:1,justifyContent:'center',padding:24,maxWidth:480,width:'100%',alignSelf:'center',gap:20}}>
        <View style={{alignItems:'center',gap:10}}>
          <Image source={require('../../assets/images/stat-workforce-logo.png')} resizeMode="contain" style={{width:220,height:110}}/>
          <Txt size={28} bold>{isLocked?'Welcome back':'Work your way.'}</Txt>
          <Txt muted>Sign in to Stat Workforce.</Txt>
        </View>
        <View style={{backgroundColor:'#fff',borderRadius:18,borderColor:palette.line,borderWidth:1,padding:20,gap:14}}>
          {isLocked?<>
            {available?<Btn title={'Sign in with '+method} disabled={busy} onPress={resume}/>:null}
            {error?<Message text={error}/>:null}
            <Btn secondary title="Use password instead" disabled={busy} onPress={()=>void run(signOut)}/>
          </>:<>
            <Field label="Email" autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" value={email} onChangeText={setEmail} placeholder="you@example.com"/>
            <Field label="Password" secureTextEntry autoCapitalize="none" autoComplete="current-password" value={password} onChangeText={setPassword}/>
            {available?<View style={{gap:4}}>
              <View style={{flexDirection:'row',alignItems:'center',gap:10,minHeight:44}}>
                <View style={{flex:1}}><Txt bold>{enabled?method+' enabled':'Use '+method+' next time'}</Txt></View>
                {!enabled?<Switch accessibilityLabel={'Use '+method+' next time'} value={setup} disabled={busy} onValueChange={setSetup} trackColor={{true:palette.teal}}/>:null}
              </View>
              <Txt muted size={13}>Sign in with your password now. {method} can unlock your saved session on this device.</Txt>
            </View>:null}
            {error?<Message text={error}/>:null}
            <Btn title={busy?'Signing in…':'Sign in'} disabled={busy||!email.includes('@')||!password} onPress={()=>void run(()=>signIn(email.trim(),password,setup&&available))}/>
            <Btn secondary title="Forgot password?" disabled={busy} onPress={()=>void Linking.openURL('https://statworkforce.com/login/recover-staff')}/>
          </>}
          {method&&!available?<Txt muted size={13}>To use {method}, set it up in device settings and allow Stat Workforce to use it.</Txt>:null}
        </View>
        {!isLocked?<Txt muted size={13}>New employee? Activate your account using your Stat Workforce invitation before signing in.</Txt>:null}
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}
