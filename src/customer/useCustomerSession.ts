import { useCallback, useEffect, useRef, useState } from 'react';
import { onIdTokenChanged, signOut, type User } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { customerServices, readCustomer, isCustomerIdentity, isEmailCustomer, REMOVED_CUSTOMERS, type CustomerProfile } from './customerStore';
import { assertCustomerAccount,finishPendingGoogleRedirect } from './customerAuth';
import {clearRememberDevice} from './rememberDevice';
import {publicCustomerError} from './customerPresentation';

export type CustomerSessionKind='none'|'anonymous'|'unverified'|'verified';
type Session={ready:boolean;user:User|null;profile:CustomerProfile|null;error:string;kind:CustomerSessionKind};
function kindOf(user:User|null):CustomerSessionKind {return !user?'none':user.isAnonymous?'anonymous':isEmailCustomer(user)?(user.emailVerified&&user.email?'verified':'unverified'):'none';}
type Operation={accepted?:Session};
const signedOut:Session={ready:true,user:null,profile:null,error:'',kind:'none'};

export function useCustomerSession() {
  const [state, setState] = useState<Session>({ready:false,user:null,profile:null,error:'',kind:'none'});
  const [retryEpoch,setRetryEpoch]=useState(0);
  const [redirectReturn,setRedirectReturn]=useState({returned:false,notice:''});
  const readEpoch=useRef(0);
  const operation=useRef<Operation|null>(null);
  const reconcile=useRef<(accepted?:Session)=>void>(()=>{});

  // The SDK emits intermediate auth/token events during signup, login, role
  // checks, email reload and credential linking. Never present those events
  // as a completed customer session while a deliberate form action is active.
  const beginOperation=useCallback(()=>{
    if(operation.current)throw new Error('Please wait for the current account action.');
    const active:Operation={};
    operation.current=active;
    ++readEpoch.current;
    return ()=>{
      if(operation.current!==active)return;
      operation.current=null;
      reconcile.current(active.accepted);
    };
  },[]);
  useEffect(() => {
    if (new URLSearchParams(location.search).get('thaniye-admin') === '1') return;
    let alive = true;
    let unsubscribe: (() => void) | undefined;
    let unwatchRemoval: (() => void) | undefined;
    let watchdog:number|undefined=window.setTimeout(() => {
      if (alive&&!operation.current) setState(old => old.ready ? old : {
        ready:true,user:null,profile:null,kind:'none',error:'Connecting is taking longer than expected. Check your connection and retry.',
      });
    },10000);
    const stopWatchdog=()=>{window.clearTimeout(watchdog);watchdog=undefined;};
    void customerServices().then(async ({auth,db}) => {
      // Do not present the restored SDK user before redirect verification and
      // role validation have run. Only a pending redirect does extra work.
      const redirect=await finishPendingGoogleRedirect();
      if (!alive) return;
      if(redirect.returned)setRedirectReturn({returned:true,notice:redirect.error?publicCustomerError(redirect.error):''});
      let authReady=false;
      function sync(accepted?:Session) {
        if(!alive||!authReady||operation.current)return;
        stopWatchdog();
        const user=auth.currentUser;
        const epoch=++readEpoch.current;
        unwatchRemoval?.();unwatchRemoval=undefined;
        const fresh=()=>alive&&!operation.current&&epoch===readEpoch.current&&auth.currentUser?.uid===user?.uid;
        if(!user){setState(signedOut);return;}
        // Only a successful explicit account operation can supply an accepted
        // state. A fresh token event alone cannot bypass the role check.
        async function restore(){
          const confirmed=accepted?.user?.uid===user!.uid&&(!accepted.profile||isCustomerIdentity(user));
          if(confirmed){
            if(fresh())setState({...accepted,user,kind:kindOf(user)});
          }else{
            setState(old=>old.user?.uid===user!.uid
              ? {...old,user,profile:isCustomerIdentity(user)?old.profile:null} : {ready:false,user:null,profile:null,error:'',kind:'none'});
            if(!user!.isAnonymous){
              if(!isEmailCustomer(user))throw new Error('Please sign in with your customer email.');
              await assertCustomerAccount(user!);
            }
            if(!fresh())return;
            const profile=isCustomerIdentity(user)?await readCustomer(user!):null;
            if(!fresh())return;
            setState({ready:true,user,profile,error:'',kind:kindOf(user)});
          }
          if(!fresh()||!isCustomerIdentity(user))return;
          unwatchRemoval=onSnapshot(doc(db,REMOVED_CUSTOMERS,user!.uid),snapshot=>{
            if(!alive||auth.currentUser?.uid!==user!.uid||!snapshot.exists())return;
            ++readEpoch.current;
            unwatchRemoval?.();unwatchRemoval=undefined;
            clearRememberDevice();
            // This is not a temporary loading transition: access is revoked.
            setState({ready:false,user:null,profile:null,error:'',kind:'none'});
            void signOut(auth).catch(error=>{
              if(alive&&auth.currentUser?.uid===user!.uid)setState({ready:true,user:null,profile:null,kind:'none',error:publicCustomerError(error)});
            });
          },()=>{/* Server rules still enforce removal. */});
        }
        void restore().catch(error=>{
          if(fresh())setState({ready:true,user:null,profile:null,kind:'none',error:publicCustomerError(error)});
        });
      }
      reconcile.current=sync;
      unsubscribe=onIdTokenChanged(auth,()=>{
        authReady=true;
        stopWatchdog();
        if(!operation.current)sync();
      },error=>{
        stopWatchdog();
        if(alive&&!operation.current)setState({ready:true,user:null,profile:null,kind:'none',error:publicCustomerError(error)});
      });
    }).catch(error=>{
      stopWatchdog();
      if(alive)setState({ready:true,user:null,profile:null,kind:'none',error:publicCustomerError(error)});
    });
    return ()=>{alive=false;++readEpoch.current;stopWatchdog();unsubscribe?.();unwatchRemoval?.();reconcile.current=()=>{};};
  },[retryEpoch]);
  return {...state,beginOperation,redirectReturned:redirectReturn.returned,redirectNotice:redirectReturn.notice,clearRedirectNotice:()=>setRedirectReturn(old=>({...old,notice:''})),
    retry:()=>{setState({ready:false,user:null,profile:null,error:'',kind:'none'});setRetryEpoch(n=>n+1);},
    accept:async(user:User,profile:CustomerProfile|null)=>{
      const {auth}=await customerServices();
      if(auth.currentUser?.uid!==user.uid)throw new Error('Session changed.');
      if(profile&&(!isCustomerIdentity(user)||profile.uid!==user.uid))throw new Error('Session changed.');
      const next:Session={ready:true,user,profile,error:'',kind:kindOf(user)};
      ++readEpoch.current;
      if(operation.current)operation.current.accepted=next;
      setState(next);
    },
    logout:async()=>{
      const {auth}=await customerServices();
      await signOut(auth);
      ++readEpoch.current;
      clearRememberDevice();
      if(operation.current)operation.current.accepted=signedOut;
      setState(signedOut);
    }
  };
}
