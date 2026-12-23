import { useEffect, useRef, useState } from 'react';
import { onIdTokenChanged, signOut, type User, type Auth } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { customerServices, readCustomer, isCustomerIdentity, isPasswordCustomer, REMOVED_CUSTOMERS, type CustomerProfile } from './customerStore';
import {clearRememberDevice} from './rememberDevice';
import {publicCustomerError} from './customerPresentation';

type Session={ready:boolean;user:User|null;profile:CustomerProfile|null;error:string};
export function useCustomerSession() {
  const [state, setState] = useState<Session>({ready:false,user:null,profile:null,error:''});
  const readEpoch=useRef(0);
  useEffect(() => {
    if (new URLSearchParams(location.search).get('thaniye-admin') === '1') return;
    let alive = true, generation = 0;
    let unsubscribe: (() => void) | undefined;
    let unwatchRemoval: (() => void) | undefined;
    let instance: Auth | undefined;
    const watchdog = window.setTimeout(() => {
      if (alive) setState(old => old.ready ? old : {
        ready: true, user: instance?.currentUser ?? old.user, profile: null,
        error: 'Connecting is taking longer than expected. Check your connection and retry.',
      });
    }, 10000);
    void customerServices().then(({auth,db}) => {
      if (!alive) return;
      instance = auth;
      unsubscribe = onIdTokenChanged(auth, user => {
        if (!alive) return;
        window.clearTimeout(watchdog);
        unwatchRemoval?.(); unwatchRemoval=undefined;
        const token = ++generation;
        const epoch=++readEpoch.current;
        if (!user) { setState({ready:true,user:null,profile:null,error:''}); return; }
        if (!isCustomerIdentity(user)) {
          setState({ready:true,user,profile:null,error:isPasswordCustomer(user)?'':'Please sign in with your customer email.'});
          return;
        }
        setState(old => old.profile?.uid === user.uid ? {...old,user} : {ready:false,user,profile:null,error:''});
        unwatchRemoval=onSnapshot(doc(db,REMOVED_CUSTOMERS,user.uid),snapshot=>{
          if(!alive||token!==generation||auth.currentUser?.uid!==user.uid||!snapshot.exists())return;
          ++generation;++readEpoch.current;
          unwatchRemoval?.();unwatchRemoval=undefined;
          clearRememberDevice();
          setState({ready:false,user,profile:null,error:''});
          void signOut(auth).catch(error=>{
            if(alive&&auth.currentUser?.uid===user.uid)setState({ready:true,user,profile:null,error:publicCustomerError(error)});
          });
        },()=>{/* Server rules still enforce removals. */});
        void readCustomer(user).then(profile => {
          if (alive && token === generation&&epoch===readEpoch.current&&auth.currentUser?.uid===user.uid)
            setState({ready:true,user,profile,error:''});
        }).catch(error => {
          if (alive && token === generation&&epoch===readEpoch.current&&auth.currentUser?.uid===user.uid)
            setState({ready:true,user,profile:null,error:publicCustomerError(error)});
        });
      }, error => {
        window.clearTimeout(watchdog);
        if (alive) setState({ready:true,user:auth.currentUser,profile:null,error:publicCustomerError(error)});
      });
    }).catch(error => {
      window.clearTimeout(watchdog);
      if (alive) setState({ready:true,user:null,profile:null,error:publicCustomerError(error)});
    });
    return () => { alive = false; generation++; readEpoch.current++; window.clearTimeout(watchdog); unsubscribe?.(); unwatchRemoval?.(); };
  }, []);
  return { ...state,
    accept: async (user: User, profile: CustomerProfile|null) => {
      const {auth}=await customerServices();
      if(auth.currentUser?.uid!==user.uid)throw new Error('Session changed.');
      if(profile&&(!isCustomerIdentity(user)||profile.uid!==user.uid))throw new Error('Session changed.');
      ++readEpoch.current;
      setState({ready:true,user,profile,error:''});
    },
    logout: async () => {
      const {auth} = await customerServices();
      await signOut(auth);
      ++readEpoch.current;
      clearRememberDevice();
      setState({ready:true,user:null,profile:null,error:''});
    }
  };
}
