import { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, type User, type Auth } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { customerServices, readCustomer, REMOVED_CUSTOMERS, type CustomerProfile } from './customerStore';
import {clearRememberDevice} from './rememberDevice';
import {publicCustomerError} from './customerPresentation';

export function useCustomerSession() {
  const [state, setState] = useState<{ ready: boolean; user: User | null; profile: CustomerProfile | null; error: string }>({ready:false,user:null,profile:null,error:''});
  useEffect(() => {
    if (new URLSearchParams(location.search).get('thaniye-admin') === '1') return;
    let alive = true, generation = 0;
    let unsubscribe: (() => void) | undefined;
    let unwatchRemoval: (() => void) | undefined;
    let instance: Auth | undefined;
    // Do not leave the first-entry popup or a requested login blocked forever.
    // The submission still waits for real Firebase authentication and server writes.
    const watchdog = window.setTimeout(() => {
      if (alive) setState(old => old.ready ? old : {
        ready: true, user: instance?.currentUser ?? old.user, profile: null,
        error: 'Connecting is taking longer than expected. Check your connection and retry.',
      });
    }, 10000);
    void customerServices().then(({auth,db}) => {
      if (!alive) return;
      instance = auth;
      unsubscribe = onAuthStateChanged(auth, user => {
        if (!alive) return;
        window.clearTimeout(watchdog);
        unwatchRemoval?.(); unwatchRemoval=undefined;
        const token = ++generation;
        if (!user) { setState({ready:true,user:null,profile:null,error:''}); return; }
        setState(old => old.profile?.uid === user.uid ? old : {ready:false,user,profile:null,error:''});
        // A permanent, UID-only marker blocks old credentials from recreating
        // their removed profile. Watch it to drop an already-open dashboard too.
        if(user.isAnonymous)unwatchRemoval=onSnapshot(doc(db,REMOVED_CUSTOMERS,user.uid),snapshot=>{
          if(!alive||token!==generation||auth.currentUser?.uid!==user.uid||!snapshot.exists())return;
          ++generation;
          unwatchRemoval?.();unwatchRemoval=undefined;
          clearRememberDevice();
          setState({ready:false,user,profile:null,error:''});
          void signOut(auth).catch(error=>{
            if(alive&&auth.currentUser?.uid===user.uid)setState({ready:true,user,profile:null,error:publicCustomerError(error)});
          });
        },()=>{/* Server-side rules still protect removed profiles; a reload retries monitoring. */});
        void readCustomer(user).then(profile => {
          if (alive && token === generation) setState(old => ({ ready:true,user,profile:old.profile?.uid === user.uid ? old.profile : profile,error:'' }));
        }).catch(error => {
          if (alive && token === generation) setState(old => old.profile?.uid === user.uid ? old : { ready:true,user,profile:null,error:publicCustomerError(error) });
        });
      }, error => {
        window.clearTimeout(watchdog);
        if (alive) setState({ready:true,user:auth.currentUser,profile:null,error:publicCustomerError(error)});
      });
    }).catch(error => {
      window.clearTimeout(watchdog);
      if (alive) setState({ready:true,user:null,profile:null,error:publicCustomerError(error)});
    });
    return () => { alive = false; generation++; window.clearTimeout(watchdog); unsubscribe?.(); unwatchRemoval?.(); };
  }, []);
  return { ...state,
    accept: (user: User, profile: CustomerProfile) => setState({ready:true,user,profile,error:''}),
    logout: async () => { const {auth} = await customerServices(); await signOut(auth); clearRememberDevice(); setState({ready:true,user:null,profile:null,error:''}); }
  };
}
