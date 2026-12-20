import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from "react";
import {AppState} from "react-native";
import { getItem, setItem, deleteItem } from "@/lib/storage";
import { login as apiLogin, identity, TOKEN_KEY } from "@/lib/api";
import { registerForPushNotificationsAsync, unregisterEmployeePush } from "@/lib/push-notifications";
import { isBiometricEnabled, authenticateWithBiometrics, setBiometricEnabled } from "@/lib/biometric";

type AuthUser = {
  id: string;
  firstName: string;
  lastName: string;
  accountType: string;
  badgeNumber: string;
  // Optional: absent in the rare fallback path where a fresh login's
  // follow-up getMe() call fails and we fall back to the login response
  // alone, which doesn't carry these.
  jobType?: { id: string; name: string } | null;
  title?: string | null;
  shiftPattern?: string | null;
  hospitalName?: string;
  units?: { id: string; name: string; type: string }[];
};

type AuthContextValue = {
  user: AuthUser | null;
  isLoading: boolean;
  // True when a stored session was restored on app launch and biometric lock
  // is enabled — the (app) screens stay hidden behind a lock screen until
  // unlock() succeeds. Never true right after a fresh signIn(): typing the
  // password already proved identity for this app open.
  isLocked: boolean;
  signIn: (email: string, password: string, enableBiometrics?: boolean) => Promise<void>;
  signOut: () => Promise<void>;
  unlock: () => Promise<boolean>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLocked, setIsLocked] = useState(false);

  useEffect(() => {
    (async () => {
      const token = await getItem(TOKEN_KEY);
      if (token) {
        try {
          const profile=await identity();
          setUser({...profile,badgeNumber:""});
          if (await isBiometricEnabled()) {
            setIsLocked(true);
          }
          registerForPushNotificationsAsync();
        } catch {
          await deleteItem(TOKEN_KEY);
        }
      }
      setIsLoading(false);
    })();
  }, []);

  useEffect(()=>{
    if(!user||isLocked)return;
    let away:number|undefined;
    let current=true;
    const sub=AppState.addEventListener("change",state=>{
      if(state==="background")away??=Date.now();
      if(state!=="active"||away===undefined)return;
      const elapsed=Date.now()-away;
      away=undefined;
      if(elapsed>=60000)void isBiometricEnabled().then(enabled=>{
        if(current&&enabled)setIsLocked(true);
      }).catch(()=>{if(current)setIsLocked(true);});
    });
    return ()=>{current=false;sub.remove();};
  },[user,isLocked]);

  async function signIn(email: string, password: string, enableBiometrics?: boolean) {
    const { token } = await apiLogin(email, password);
    // Never persist a session while first-time enrollment is pending.
    if (enableBiometrics && !(await isBiometricEnabled())) {
      const verified = await authenticateWithBiometrics("Enable biometric sign-in for Stat Workforce");
      if (!verified) throw new Error("Verification canceled or unsuccessful. Retry or turn off setup to sign in with your password.");
      await setBiometricEnabled(true);
    }
    await setItem(TOKEN_KEY, token);
    try {
      const profile=await identity();
      setUser({...profile,badgeNumber:""});
    } catch (e) { await deleteItem(TOKEN_KEY); throw e; }
    setIsLocked(false);
    registerForPushNotificationsAsync();
  }

  const signOut=useCallback(async()=>{
    await unregisterEmployeePush().catch(()=>undefined);
    await deleteItem(TOKEN_KEY);
    setUser(null);
    setIsLocked(false);
  },[]);

  async function unlock() {
    const success = await authenticateWithBiometrics('Unlock Stat Workforce');
    if (success) setIsLocked(false);
    return success;
  }

  return (
    <AuthContext.Provider value={{ user, isLoading, isLocked, signIn, signOut, unlock }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
