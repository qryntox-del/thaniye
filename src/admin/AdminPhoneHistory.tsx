import { useEffect,useRef,useState } from 'react';
import { X } from 'lucide-react';
import { doc,getDocFromServer,type QueryDocumentSnapshot } from 'firebase/firestore';
import { historyDate,dateMillis,readPhoneAccounts,type PhoneAccount } from '../customer/customerHistory';
import { RequestHistoryList } from '../customer/RequestHistoryList';
import { auth,db } from '../lib/firebase';
import { requireAdmin } from './directoryFirestore';
import { CUSTOMERS,parseCustomer,genderLabels } from '../customer/customerStore';
import { withDeadline } from '../integrations/publicRequest';

// A row's history belongs to that exact UID (not to every customer who
// entered the same phone number). The explicit number lookup stays separate.
async function readSelectedAccount(uid:string):Promise<PhoneAccount|null>{
  const admin=await withDeadline(requireAdmin(),12000);
  const result=await withDeadline(getDocFromServer(doc(db,CUSTOMERS,uid)),15000);
  if(auth.currentUser?.uid!==admin)throw new Error('Admin session changed.');
  if(!result.exists())return null;
  const data=result.data();
  const profile=parseCustomer(result.id,data);
  if(!profile||profile.uid!==uid)throw new Error('Customer profile requires review.');
  return {profile,createdAt:dateMillis(data.createdAt),lastLoginAt:dateMillis(data.lastLoginAt)};
}

export function AdminPhoneHistory({phone,initialUid,onClose}:{phone:string;initialUid?:string;onClose:()=>void}){
  const [accounts,setAccounts]=useState<PhoneAccount[]>([]);
  const [selected,setSelected]=useState<string|null>(initialUid??null);
  const [busy,setBusy]=useState(true);
  const [error,setError]=useState('');
  const [more,setMore]=useState(false);
  const cursor=useRef<QueryDocumentSnapshot|undefined>(undefined);
  const generation=useRef(0);
  const panel=useRef<HTMLElement>(null);
  async function load(append=false){
    const token=++generation.current;setBusy(true);setError('');
    if(!append){cursor.current=undefined;setAccounts([]);setMore(false);}
    try{
      if(initialUid){
        const account=await readSelectedAccount(initialUid);
        if(token!==generation.current)return;
        setAccounts(account?[account]:[]);setSelected(account?.profile.uid??null);setMore(false);
        return;
      }
      const page=await readPhoneAccounts(phone,append?cursor.current:undefined);
      if(token!==generation.current)return;
      cursor.current=page.cursor;setMore(page.more);
      setAccounts(old=>append?[...old,...page.items.filter(item=>!old.some(other=>other.profile.uid===item.profile.uid))]:page.items);
      setSelected(old=>old??page.items[0]?.profile.uid??null);
    }catch{if(token===generation.current)setError('Unable to load customer details. Check your connection and retry.');}
    finally{if(token===generation.current)setBusy(false);}
  }
  useEffect(()=>{panel.current?.focus({preventScroll:true});panel.current?.scrollIntoView({block:'start',behavior:'auto'});void load();return()=>{generation.current++;};},[phone,initialUid]);
  return <section ref={panel} tabIndex={-1} className="tc-admin-phone-history" aria-label={initialUid?'Customer history':'Phone history'}>
    <div className="tf-top"><div><h3>Customer history</h3><p>{initialUid?'Selected account':phone+' · Unverified number'}</p></div><button type="button" className="tf-secondary" onClick={onClose}><X size={16}/> Close</button></div>
    <p className="tc-history-note">{initialUid?'This is the selected customer’s own profile and request history.':'Profiles with the same entered number are listed separately. A shared number does not establish their identity.'}</p>
    {busy&&<p role="status">Loading customer details…</p>}
    {error&&<p role="alert">{error} <button type="button" className="tf-secondary" onClick={()=>void load()}>Retry</button></p>}
    {!busy&&!error&&!accounts.length&&<p>{initialUid?'This customer profile is no longer available.':'No registered profiles found for this number.'}</p>}
    {accounts.map(({profile,createdAt,lastLoginAt})=><article key={profile.uid} className="tc-admin-history-account">
      <strong>{profile.name}</strong><small>{profile.careId}</small>
      <dl className="tc-admin-profile-details tc-admin-history-details">
        <div><dt>Full name</dt><dd>{profile.name}</dd></div>
        <div><dt>Verified email</dt><dd>{profile.email||'Not linked (legacy account)'}</dd></div>
        <div><dt>Gender</dt><dd>{genderLabels[profile.gender]}</dd></div>
        <div><dt>Mobile (unverified)</dt><dd>{profile.phone}</dd></div>
        <div><dt>Registered</dt><dd>{historyDate(createdAt)}</dd></div>
        <div><dt>Last profile save</dt><dd>{historyDate(lastLoginAt)}</dd></div>
      </dl>
      <button type="button" className="tf-secondary" onClick={()=>setSelected(old=>old===profile.uid?null:profile.uid)} aria-expanded={selected===profile.uid}>{selected===profile.uid?'Hide history':'View service history'}</button>
      {selected===profile.uid&&<RequestHistoryList key={profile.uid} scope="admin" uid={profile.uid}/>}
    </article>)}
    {more&&<button type="button" className="tf-secondary" disabled={busy} onClick={()=>void load(true)}>Load more matching profiles</button>}
  </section>;
}
