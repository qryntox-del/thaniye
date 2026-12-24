import { useEffect, useRef, useState } from 'react';
import { collection, doc, getDocFromServer, getDocsFromServer, limit, orderBy, query, serverTimestamp, startAfter, updateDoc, where, type DocumentSnapshot, type QueryDocumentSnapshot } from 'firebase/firestore';
import { RefreshCw, Search, Trash2 } from 'lucide-react';
import { auth, db } from '../lib/firebase';
import { requireAdmin } from './directoryFirestore';
import { CUSTOMERS, REQUESTS, parseCustomer, genderLabels, customerError, normalizePhone, type CustomerProfile, type RequestStatus } from '../customer/customerStore';
import { SERVICES_DATA } from '../data/services';
import type { ProfileRecord } from './directorySchema';
import './customer-records.css';
import {AdminPhoneHistory} from './AdminPhoneHistory';
import {deleteCustomerRecords} from './deleteCustomerRecords';
import {backfillRequestReferences} from './backfillRequestReferences';
import {backfillCareReferences} from './backfillCareReferences';
import { requestDisplayReference,PUBLIC_REFERENCE_PATTERN,LEGACY_REFERENCE_PATTERN } from '../customer/requestReference';

const statuses:Record<RequestStatus,string>={awaiting_confirmation:'Awaiting WhatsApp confirmation',received:'Received',resolved:'Resolved',cancelled:'Cancelled'};
type Row={id:string;data:Record<string,unknown>;customer:CustomerProfile|null};
const dateLabel=(value:unknown)=>{try{const date=(value as {toDate:()=>Date}).toDate();return new Intl.DateTimeFormat('en-IN',{dateStyle:'medium',timeStyle:'short'}).format(date);}catch{return '—';}};
const string=(value:unknown)=>typeof value==='string'?value:'';
export function CustomerRecords({mode,profiles}:{mode:'customers'|'requests';profiles:ProfileRecord[]}) {
  const [rows,setRows]=useState<Row[]>([]);
  const [search,setSearch]=useState('');
  const [phoneHistory,setPhoneHistory]=useState<{phone:string;uid?:string}|null>(null);
  const [status,setStatus]=useState('all');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [more,setMore]=useState(false);
  const [drafts,setDrafts]=useState<Record<string,RequestStatus>>({});
  const [saving,setSaving]=useState<string|null>(null);
  const [notice,setNotice]=useState('');
  const deleting=useRef(false);
  const updatingReferences=useRef(false);
  const cursor=useRef<QueryDocumentSnapshot|null>(null);
  const generation=useRef(0);
  const customers=mode==='customers';
  function findNumberHistory(){
    try{setPhoneHistory({phone:normalizePhone(search)});setError('');}
    catch{setError('Enter a valid mobile number, including country code if outside India.');}
  }
  const collectionName=customers?CUSTOMERS:REQUESTS;
  async function load(append=false) {
    const token=++generation.current;
    setBusy(true);setError('');setNotice('');
    if(!append){cursor.current=null;setRows([]);setMore(false);setDrafts({});}
    try {
      const admin=await requireAdmin();
      const base=collection(db,collectionName);
      const snap=await getDocsFromServer(cursor.current&&append?
        query(base,orderBy('createdAt','desc'),startAfter(cursor.current),limit(50)):
        query(base,orderBy('createdAt','desc'),limit(50)));
      const lookup=new Map<string,Promise<CustomerProfile|null>>();
      const parsed=await Promise.all(snap.docs.map(async item=>{
        const data=item.data() as Record<string,unknown>;
        if(customers)return {id:item.id,data,customer:parseCustomer(item.id,data)};
        const uid=string(data.uid);
        if(uid&&!lookup.has(uid))lookup.set(uid,getDocFromServer(doc(db,CUSTOMERS,uid)).then(s=>s.exists()?parseCustomer(s.id,s.data()):null));
        return {id:item.id,data,customer:uid?await lookup.get(uid)??null:null};
      }));
      if(token!==generation.current||auth.currentUser?.uid!==admin)return;
      cursor.current=snap.docs.at(-1)??cursor.current;setMore(snap.size===50);setRows(old=>append?[...old,...parsed]:parsed);
    }catch(e){if(token===generation.current)setError(customerError(e));}
    finally{if(token===generation.current)setBusy(false);}
  }
  useEffect(()=>{void load();return()=>{generation.current++;};},[mode]);
  async function findReference() {
    const entered=search.trim();
    const upper=entered.toUpperCase();
    const isPublic=PUBLIC_REFERENCE_PATTERN.test(upper);
    const id=isPublic?upper:customers&&entered.startsWith('TH-')?entered.slice(3):entered;
    if(busy||saving)return;
    if(!isPublic&&!LEGACY_REFERENCE_PATTERN.test(id)){setError(customers?'Enter the exact Care ID.':'Enter the exact request reference from WhatsApp.');return;}
    const token=++generation.current;
    setBusy(true);setError('');setRows([]);setMore(false);setDrafts({});setStatus('all');cursor.current=null;
    try{
      const admin=await requireAdmin();
      let snap:DocumentSnapshot|undefined;
      if(isPublic){
        const result=await getDocsFromServer(query(collection(db,collectionName),where('publicReference','==',id),limit(2)));
        if(token!==generation.current||auth.currentUser?.uid!==admin)return;
        if(result.size>1){setError('Duplicate reference requires administrator review.');return;}
        snap=result.docs[0];
      }else{
        snap=await getDocFromServer(doc(db,collectionName,id));
      }
      if(token!==generation.current||auth.currentUser?.uid!==admin)return;
      if(!snap||!snap.exists()){setError(customers?'No customer found with that Care ID.':'No request found with that reference.');return;}
      const data=snap.data() as Record<string,unknown>;
      if(customers){setRows([{id:snap.id,data,customer:parseCustomer(snap.id,data)}]);return;}
      const uid=string(data.uid);
      const customerSnap=uid?await getDocFromServer(doc(db,CUSTOMERS,uid)):null;
      if(token!==generation.current||auth.currentUser?.uid!==admin)return;
      setRows([{id:snap.id,data,customer:customerSnap?.exists()?parseCustomer(customerSnap.id,customerSnap.data()):null}]);
    }catch(e){if(token===generation.current)setError(customerError(e));}
    finally{if(token===generation.current)setBusy(false);}
  }
  // Exact email lookup queries the database, not only the first 50 loaded
  // records. Matching email records remain separate by Firebase UID.
  async function findEmail() {
    const entered=search.trim();
    if(!customers||busy||saving)return;
    if(entered.length>254||!/^\S+@\S+\.\S+$/.test(entered)){setError('Enter the customer’s exact email address.');return;}
    const token=++generation.current;
    setBusy(true);setError('');setNotice('');setPhoneHistory(null);setRows([]);setMore(false);setDrafts({});cursor.current=null;
    try{
      const admin=await requireAdmin();
      const variants=[...new Set([entered,entered.toLowerCase()])];
      const result=await getDocsFromServer(query(collection(db,CUSTOMERS),where('email','in',variants),limit(50)));
      if(token!==generation.current||auth.currentUser?.uid!==admin)return;
      const matches=result.docs.map(item=>{
        const data=item.data() as Record<string,unknown>;
        return {id:item.id,data,customer:parseCustomer(item.id,data)};
      });
      setRows(matches);
      if(!matches.length)setNotice('No registered customer profile found with that email.');
      else if(result.size===50)setNotice('Showing up to 50 exact email matches. Use a Care ID to find a specific account.');
    }catch(e){if(token===generation.current)setError(customerError(e));}
    finally{if(token===generation.current)setBusy(false);}
  }
  async function changeStatus(id:string,next:RequestStatus) {
    if(saving)return;
    const token=generation.current;
    setSaving(id);setError('');
    try{const admin=await requireAdmin();await updateDoc(doc(db,REQUESTS,id),{status:next,updatedAt:serverTimestamp()});
      if(token!==generation.current||auth.currentUser?.uid!==admin)return;
      setRows(old=>old.map(row=>row.id===id?{...row,data:{...row.data,status:next}}:row));
      setDrafts(old=>{const copy={...old};delete copy[id];return copy;});
    }catch(e){if(token===generation.current)setError(customerError(e));}finally{if(token===generation.current)setSaving(null);}
  }
  async function updateReferences(){
    if(busy||saving||updatingReferences.current)return;
    if(!window.confirm(customers?'Assign permanent Care IDs to older customer profiles?\n\nThe code will use each customer’s original registration date and the next available shared serial. Existing formatted IDs, login credentials, profiles and request history remain unchanged. Continue?':'Assign standard reference IDs to all older support requests?\n\nAlready issued references, customer profiles, dates, status and request contents stay unchanged. Older requests receive the next available number for their original India date. Old WhatsApp messages still work in exact reference search. Continue?'))return;
    updatingReferences.current=true;
    const token=++generation.current;
    setBusy(true);setError('');setNotice(customers?'Checking older customer profiles…':'Checking older requests…');setPhoneHistory(null);
    try{
      const result=await (customers?backfillCareReferences:backfillRequestReferences)(progress=>{
        if(token===generation.current)setNotice('Updated '+progress.updated+' · already numbered '+progress.existing+' · needs review '+progress.review);
      },()=>token===generation.current);
      if(token!==generation.current)return;
      setSearch('');setStatus('all');
      const reloadToken=generation.current+1;
      await load();
      if(reloadToken!==generation.current)return;
      setNotice('Reference update complete: '+result.updated+' updated, '+result.existing+' already numbered, '+result.review+' need review.');
    }catch(e){
      if(token===generation.current){setError('Reference update paused. Completed updates are safe to keep. Retry the update button. '+customerError(e));setBusy(false);}
    }finally{updatingReferences.current=false;}
  }
  async function removeCustomer(row:Row){
    if(!customers||busy||saving||deleting.current)return;
    const uid=row.id;
    const label=row.customer?.name||'Customer';
    const confirmed=window.confirm('Permanently delete '+label+' ('+(row.customer?.careId??'Care ID unavailable')+')?\n\nThis removes this customer profile and all of its website support requests from both dashboards. Other profiles using the same mobile number will not be deleted. Existing WhatsApp messages are not removed. This action cannot be undone.');
    if(!confirmed)return;
    const token=generation.current;
    deleting.current=true;setSaving(uid);setError('');setNotice('');setPhoneHistory(null);
    try{
      const result=await deleteCustomerRecords(uid);
      if(token!==generation.current||auth.currentUser?.uid!==result.admin)return;
      setRows(old=>old.filter(item=>item.id!==uid));
      setNotice('Customer and website request history deleted.');
    }catch(e){
      if(token===generation.current)setError('Deletion did not finish or could not be confirmed. Keep this record selected and retry Delete after checking your connection. '+customerError(e));
    }finally{
      deleting.current=false;
      if(token===generation.current)setSaving(null);
    }
  }
  const serviceLabel=(id:unknown)=>SERVICES_DATA.find(s=>s.id===id)?.title??string(id);
  const consultantLabel=(id:unknown)=>id?profiles.find(p=>p.id===id)?.fullName??string(id):'Thaniye team';
  const filtered=rows.filter(r=>(customers||status==='all'||r.data.status===status)&&
    [r.id,customers?'TH-'+r.id:'',requestDisplayReference(r.id,r.data),r.customer?.name,r.customer?.phone,r.customer?.email,r.customer?genderLabels[r.customer.gender]:'',r.customer?.careId,serviceLabel(r.data.serviceId),consultantLabel(r.data.consultantId)].join(' ').toLowerCase().includes(search.trim().toLowerCase()));
  return <section className="tf-panel tc-admin-records">
    <div className="tf-top"><div><h2>{customers?'Customer Details':'Customer support requests'}</h2><p>{customers?'Registered customer profiles from Google and email sign-in. Email is linked to the saved profile; mobile numbers are self-reported, not SMS-verified.':'Requests are saved before handoff. Mark Received only after the message arrives in the official WhatsApp inbox.'}</p></div><button type="button" className="tf-secondary" disabled={busy||!!saving} onClick={()=>void load()}><RefreshCw size={16}/> Refresh</button></div>
    <div className="tf-filter-row"><label><span><Search size={15}/> Search loaded records</span><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Name, email, mobile, reference or Care ID"/></label>{!customers&&<label>Status<select value={status} onChange={e=>setStatus(e.target.value)}><option value="all">All statuses</option>{Object.entries(statuses).map(([v,label])=><option value={v} key={v}>{label}</option>)}</select></label>}</div>
    {customers&&<div className="tc-admin-lookup-buttons">
      <button type="button" className="tf-secondary" disabled={!search.includes('@')||busy||!!saving} onClick={()=>void findEmail()}><Search size={15}/> Find exact email</button>
      <button type="button" className="tf-secondary" disabled={!search.trim()||search.includes('@')||busy||!!saving} onClick={findNumberHistory}><Search size={15}/> Find number history</button>
    </div>}
    {phoneHistory&&<AdminPhoneHistory key={phoneHistory.phone+':'+(phoneHistory.uid??'')} phone={phoneHistory.phone} initialUid={phoneHistory.uid} onClose={()=>setPhoneHistory(null)}/>}
    {<button type="button" className="tf-secondary" disabled={busy||!!saving||!search.trim()} onClick={()=>void findReference()}><Search size={15}/> {customers?'Find exact Care ID':'Find exact reference'}</button>}
    {<button type="button" className="tf-secondary" disabled={busy||!!saving} onClick={()=>void updateReferences()}>{customers?'Update old Care IDs':'Update old references'}</button>}
    {error&&<p className="tf-message tf-alert" role="alert">{error}</p>}
    {notice&&<p className="tf-message" role="status">{notice}</p>}
    <p className="tc-admin-count" role="status">{busy?'Loading records…':filtered.length+' shown · '+rows.length+' loaded'}</p>
    <div className="tc-admin-table-wrap"><table className="tc-admin-table"><thead><tr><th>Customer / Care ID</th><th>Customer details</th>{customers?<><th>Joined</th><th>Last profile save</th><th>Actions</th></>:<><th>Service / consultant</th><th>Enquiry</th><th>Created / reference</th><th>Status</th></>}</tr></thead><tbody>
      {filtered.map(row=><tr key={row.id}><td><strong>{row.customer?.name??'Unavailable'}</strong><small>{row.customer?.careId??'Care ID unavailable'}</small></td><td>{row.customer?(customers?<dl className="tc-admin-profile-details">
        <div><dt>Full name</dt><dd>{row.customer.name}</dd></div>
        <div><dt>Verified email</dt><dd>{row.customer.email||'Not linked (legacy account)'}</dd></div>
        <div><dt>Gender</dt><dd>{genderLabels[row.customer.gender]}</dd></div>
        <div><dt>Mobile (unverified)</dt><dd>{row.customer.phone}</dd></div>
      </dl>:<details className="tc-admin-disclosure">
        <summary>View details</summary>
        <dl>
          <div><dt>Full name</dt><dd>{row.customer.name}</dd></div>
          <div><dt>Mobile (unverified)</dt><dd>{row.customer.phone}</dd></div>
          <div><dt>Verified email</dt><dd>{row.customer.email||'Not linked (legacy account)'}</dd></div>
          <div><dt>Gender</dt><dd>{genderLabels[row.customer.gender]}</dd></div>
          <div><dt>Care ID</dt><dd>{row.customer.careId}</dd></div>
          {!customers&&<div><dt>Request reference</dt><dd>{requestDisplayReference(row.id,row.data)}</dd></div>}
        </dl>
      </details>):<small>Details unavailable</small>}
      {row.customer&&<button type="button" className="tf-secondary tc-admin-history-button" disabled={busy||!!saving} onClick={()=>setPhoneHistory({phone:row.customer!.phone,uid:row.customer!.uid})} aria-label={'View customer history for '+row.customer.name}>View history</button>}</td>
        {customers?<><td>{dateLabel(row.data.createdAt)}</td><td>{dateLabel(row.data.lastLoginAt)}</td><td><button type="button" className="tf-secondary tc-admin-delete" disabled={busy||!!saving} aria-label={'Delete customer '+(row.customer?.name??row.id)} onClick={()=>void removeCustomer(row)}><Trash2 size={15}/>{saving===row.id?'Deleting…':'Delete'}</button></td></>:<><td><strong>{serviceLabel(row.data.serviceId)}</strong><small>{consultantLabel(row.data.consultantId)}</small></td><td>{string(row.data.requirement)||'—'}</td><td>{dateLabel(row.data.createdAt)}<small>{requestDisplayReference(row.id,row.data)}</small></td>
          <td><div className="tc-admin-status">{statuses[row.data.status as RequestStatus]??'Unknown'}</div><select aria-label={'Status for '+requestDisplayReference(row.id,row.data)} value={drafts[row.id]??string(row.data.status)} disabled={!!saving||busy} onChange={e=>setDrafts(old=>({...old,[row.id]:e.target.value as RequestStatus}))}>{Object.entries(statuses).map(([v,label])=><option key={v} value={v}>{label}</option>)}</select><button type="button" className="tf-secondary" disabled={!drafts[row.id]||drafts[row.id]===row.data.status||!!saving||busy} onClick={()=>void changeStatus(row.id,drafts[row.id])}>{saving===row.id?'Saving…':'Save status'}</button></td></>}
      </tr>)}
    </tbody></table></div>
    {!busy&&!filtered.length&&!error&&<p className="tc-admin-count">{rows.length?'No matching records.':'No records yet.'}</p>}
    {more&&<button type="button" className="tf-secondary" disabled={busy||!!saving} onClick={()=>void load(true)}>Load more records</button>}
  </section>;
}
