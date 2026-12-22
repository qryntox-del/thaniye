import { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { customerServices, readCustomer, customerError, type CustomerProfile } from './customerStore';

export function useCustomerSession() {
  const [state, setState] = useState<{ ready: boolean; user: User | null; profile: CustomerProfile | null; error: string }>({ready:false,user:null,profile:null,error:''});
  useEffect(() => {
    if (new URLSearchParams(location.search).get('thaniye-admin') === '1') return;
    let alive = true, generation = 0;
    let unsubscribe: (() => void) | undefined;
    void customerServices().then(({auth}) => {
      if (!alive) return;
      unsubscribe = onAuthStateChanged(auth, user => {
        const token = ++generation;
        if (!user) { setState({ready:true,user:null,profile:null,error:''}); return; }
        setState({ready:false,user,profile:null,error:''});
        void readCustomer(user).then(profile => {
          if (alive && token === generation) setState(old => ({ ready:true,user,profile:old.profile?.uid === user.uid ? old.profile : profile,error:'' }));
        }).catch(error => {
          if (alive && token === generation) setState(old => old.profile?.uid === user.uid ? old : { ready:true,user,profile:null,error:customerError(error) });
        });
      });
    }).catch(error => { if (alive) setState({ready:true,user:null,profile:null,error:customerError(error)}); });
    return () => { alive = false; generation++; unsubscribe?.(); };
  }, []);
  return { ...state,
    accept: (user: User, profile: CustomerProfile) => setState({ready:true,user,profile,error:''}),
    logout: async () => { const {auth} = await customerServices(); await signOut(auth); setState({ready:true,user:null,profile:null,error:''}); }
  };
}
