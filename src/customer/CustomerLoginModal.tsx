import { useRef, useState, useEffect, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import { ArrowRight, CircleUserRound, LogOut } from 'lucide-react';
import { CustomerDialog } from './CustomerDialog';
import { RequestHistoryList } from './RequestHistoryList';
import { saveCustomer, keepCustomerSignedIn, genderLabels, type Gender, type CustomerProfile } from './customerStore';
import {remembersDevice,storageUsable} from './rememberDevice';
import {indexedStorageUsable} from './sessionPersistence';
import {publicCustomerError} from './customerPresentation';

type Props={profile:CustomerProfile|null;dashboard:boolean;sessionError?:string;onClose:()=>void;onComplete:(user:User,profile:CustomerProfile)=>void;onLogout:()=>Promise<void>};
export function CustomerLoginModal({profile,dashboard,sessionError,onClose,onComplete,onLogout}:Props) {
  const [name,setName]=useState(profile?.name??'');
  const [phone,setPhone]=useState(profile?.phone??'');
  const [gender,setGender]=useState<Gender|''>(profile?.gender??'');
  const [consent,setConsent]=useState(false);
  const [remember,setRemember]=useState(true);
  const [remembered,setRemembered]=useState(()=>remembersDevice());
  const [durableAvailable,setDurableAvailable]=useState<boolean|null>(null);
  useEffect(()=>{
    let active=true;
    if(storageUsable('localStorage'))setDurableAvailable(true);
    else void indexedStorageUsable().then(ok=>{if(active)setDurableAvailable(ok);});
    return ()=>{active=false;};
  },[]);
  const [history,setHistory]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const submitting=useRef(false);
  const [stage,setStage]=useState('Please wait…');
  const errorRef=useRef<HTMLParagraphElement>(null);
  useEffect(()=>{if(error)errorRef.current?.scrollIntoView({block:'nearest',behavior:'auto'});},[error]);
  async function submit(e:FormEvent) {
    e.preventDefault();
    if(submitting.current)return;
    setError('');
    // Read form controls, including browser autofill values, rather than silently
    // rejecting on a stale React field state or native validation popup.
    const data=new FormData(e.currentTarget as HTMLFormElement);
    const firstName=String(data.get('name')??'').trim();
    const mobile=String(data.get('phone')??'').trim();
    const chosenGender=String(data.get('gender')??profile?.gender??'') as Gender|'';
    if(!firstName||firstName.length>80){setError('Please enter your first name.');return;}
    if(!mobile){setError('Please enter your mobile number.');return;}
    if(!chosenGender||!Object.hasOwn(genderLabels,chosenGender)){setError('Please select your gender.');return;}
    if(!data.has('consent')){setError('Please tick the consent checkbox to continue.');return;}
    submitting.current=true;setBusy(true);setStage('Connecting to Thaniye…');
    try {
      const result=await saveCustomer(firstName,mobile,chosenGender,setStage,data.has('remember'));
      onComplete(result.user,result.profile);
    }catch(error){setError(publicCustomerError(error));}
    finally{setBusy(false);submitting.current=false;}
  }
  async function logout(close=true){setBusy(true);setError('');try{await onLogout();if(close)onClose();else{setName('');setPhone('');setGender('');setConsent(false);}}catch(e){setError(publicCustomerError(e));}finally{setBusy(false);}}
  async function rememberCurrent(){
    if(!profile||busy)return;
    setBusy(true);setError('');
    try{
      const saved=await keepCustomerSignedIn(profile.uid);
      setRemembered(saved);
      if(!saved)setError('You can continue using this session. To keep your sign-in, open Thaniye in your regular browser.');
    }catch(e){setError(publicCustomerError(e));}finally{setBusy(false);}
  }
  if(dashboard&&profile)return <CustomerDialog title={`Hi, ${profile.name.trim().split(/\s+/)[0]||profile.name}`} description="Customer Dashboard" onClose={onClose} busy={busy}>
    <div className="tc-dashboard-identity"><CircleUserRound size={36} strokeWidth={1.4}/><strong>{profile.name}</strong></div>
    <dl className="tc-dashboard-details"><div><dt>Name</dt><dd>{profile.name}</dd></div><div><dt>Mobile number</dt><dd>{profile.phone}</dd></div><div><dt>Gender</dt><dd>{genderLabels[profile.gender]}</dd></div></dl>
    <button type="button" className="tc-secondary" onClick={()=>setHistory(value=>!value)} aria-expanded={history}>{history?'Hide request history':'View request history'}</button>
    {history&&<RequestHistoryList key={profile.uid} uid={profile.uid} scope="customer"/>}
    {error&&<p ref={errorRef} className="tc-note" role="alert">{error}</p>}
    <details>
      <summary className="tc-text-button">Account settings</summary>
      <div className="tc-form" style={{marginTop:12}}>
        <p className="tc-note">{remembered?'You are staying signed in on this browser. Sign out before someone else uses this device.':'Your current session is active. Enable saved sign-in only on a private device.'}</p>
        <button type="button" className="tc-secondary" onClick={()=>void rememberCurrent()} disabled={busy}>{remembered?'Refresh saved sign-in':'Keep me signed in on this device'}</button>
        <button type="button" className="tc-secondary" onClick={()=>void logout()} disabled={busy}><LogOut size={17}/> Sign out of this device</button>
      </div>
    </details>
  </CustomerDialog>;
  return <CustomerDialog title={profile?'Welcome back':'Welcome to Thaniye'} description="Enter your details to get personalised support." onClose={onClose} busy={busy}>
    <form className="tc-form" onSubmit={submit} noValidate>
      {sessionError&&!error&&!busy&&<p className="tc-note" role="status">{sessionError}</p>}
      <label>First name<input name="name" value={name} onChange={e=>setName(e.target.value)} autoComplete="given-name" readOnly={!!profile} required maxLength={80} placeholder="Your first name" pattern={String.raw`.*\S.*`}/></label>
      <label>Gender<select name="gender" disabled={!!profile} value={gender} onChange={e=>setGender(e.target.value as Gender| '')} required><option value="" disabled>Select gender</option>{Object.entries(genderLabels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
      <label>Mobile number<input name="phone" value={phone} onChange={e=>setPhone(e.target.value)} type="tel" autoComplete="tel" readOnly={!!profile} required placeholder="+91 98765 43210" maxLength={24}/></label>
      <label className="tc-consent"><input type="checkbox" name="consent" required checked={consent} onChange={e=>setConsent(e.target.checked)}/><span>I agree to save these details with the authorised Thaniye care team. <a href="/website-upgrade/privacy.html" target="_blank" rel="noreferrer">Privacy policy</a>.</span></label>
      <label className="tc-consent"><input type="checkbox" name="remember" checked={remember} onChange={e=>setRemember(e.target.checked)} disabled={busy}/><span>Keep me signed in on this private device when browser storage permits. Uncheck on shared devices.</span></label>
      {error&&<p ref={errorRef} className="tc-note" role="alert">{error}</p>}
      {remember&&durableAvailable===false&&!busy&&<p className="tc-note" role="status">This browser only supports temporary sign-in. You can continue for this visit, but closing or refreshing may end your session. Use your regular browser to keep access to your Care ID and history.</p>}
      {busy&&<p className="tc-note" role="status" aria-live="polite">{stage}</p>}
      <button className="tc-primary" type="submit" disabled={busy}>{busy?stage:'Continue'}<ArrowRight size={17}/></button>
      {profile&&<button type="button" className="tc-text-button" disabled={busy} onClick={()=>void logout(false)}>Use different details</button>}
      <p className="tc-note">Your number is not verified. If your browser cannot save the login, you can continue for this visit only. Clearing browser data or changing devices may end your session. Sign out on shared devices.</p>
    </form>
  </CustomerDialog>;
}
