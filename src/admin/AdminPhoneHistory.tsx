import { useEffect,useRef,useState } from 'react';
import { X } from 'lucide-react';
import type { QueryDocumentSnapshot } from 'firebase/firestore';
import { historyDate,readPhoneAccounts,type PhoneAccount } from '../customer/customerHistory';
import { RequestHistoryList } from '../customer/RequestHistoryList';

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
      const page=await readPhoneAccounts(phone,append?cursor.current:undefined);
      if(token!==generation.current)return;
      cursor.current=page.cursor;setMore(page.more);
      setAccounts(old=>append?[...old,...page.items.filter(item=>!old.some(other=>other.profile.uid===item.profile.uid))]:page.items);
      setSelected(old=>old??page.items[0]?.profile.uid??null);
    }catch{if(token===generation.current)setError('Unable to load matching profiles. Check your connection and retry.');}
    finally{if(token===generation.current)setBusy(false);}
  }
  useEffect(()=>{panel.current?.focus({preventScroll:true});panel.current?.scrollIntoView({block:'start',behavior:'auto'});void load();return()=>{generation.current++;};},[phone]);
  return <section ref={panel} tabIndex={-1} className="tc-admin-phone-history" aria-label="Phone history">
    <div className="tf-top"><div><h3>Customer history</h3><p>{phone} · Unverified number</p></div><button type="button" className="tf-secondary" onClick={onClose}><X size={16}/> Close</button></div>
    <p className="tc-history-note">Profiles with the same entered number are listed separately. A shared number does not establish their identity.</p>
    {busy&&<p role="status">Loading matching customer profiles…</p>}
    {error&&<p role="alert">{error} <button type="button" className="tf-secondary" onClick={()=>void load()}>Retry</button></p>}
    {!busy&&!error&&!accounts.length&&<p>No registered profiles found for this number.</p>}
    {accounts.map(({profile,createdAt,lastLoginAt})=><article key={profile.uid} className="tc-admin-history-account">
      <strong>{profile.name}</strong><small>{profile.careId}</small>
      <small>Registered: {historyDate(createdAt)}</small><small>Last profile save: {historyDate(lastLoginAt)}</small>
      <button type="button" className="tf-secondary" onClick={()=>setSelected(old=>old===profile.uid?null:profile.uid)} aria-expanded={selected===profile.uid}>{selected===profile.uid?'Hide history':'View service history'}</button>
      {selected===profile.uid&&<RequestHistoryList key={profile.uid} scope="admin" uid={profile.uid}/>}
    </article>)}
    {more&&<button type="button" className="tf-secondary" disabled={busy} onClick={()=>void load(true)}>Load more matching profiles</button>}
  </section>;
}
