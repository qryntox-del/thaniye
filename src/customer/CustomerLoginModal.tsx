import { useRef, useState, useEffect, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import { ArrowRight, CircleUserRound, LogOut } from 'lucide-react';
import { CustomerDialog } from './CustomerDialog';
import { RequestHistoryList } from './RequestHistoryList';
import { customerError, saveCustomer, keepCustomerSignedIn, genderLabels, type Gender, type CustomerProfile } from './customerStore';
import {remembersDevice} from './rememberDevice';

type Props={profile:CustomerProfile|null;dashboard:boolean;sessionError?:string;onClose:()=>void;onComplete:(user:User,profile:CustomerProfile)=>void;onLogout:()=>Promise<void>};
export function CustomerLoginModal({profile,dashboard,sessionError,onClose,onComplete,onLogout}:Props) {
  const [name,setName]=useState(profile?.name??'');
  const [phone,setPhone]=useState(profile?.phone??'');
  const [gender,setGender]=useState<Gender|''>(profile?.gender??'');
  const [consent,setConsent]=useState(false);
  const [remember,setRemember]=useState(true);
  const [remembered,setRemembered]=useState(()=>remembersDevice());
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
    const fullName=String(data.get('name')??'').trim();
    const mobile=String(data.get('phone')??'').trim();
    const chosenGender=String(data.get('gender')??profile?.gender??'') as Gender|'';
    if(!fullName||fullName.length>80){setError('Please enter your full name.');return;}
    if(!mobile){setError('Please enter your mobile number.');return;}
    if(!chosenGender||!Object.hasOwn(genderLabels,chosenGender)){setError('Please select your gender.');return;}
    if(!data.has('consent')){setError('Please tick the consent checkbox to continue.');return;}
    submitting.current=true;setBusy(true);setStage('Connecting to Thaniye…');
    try {
      const result=await saveCustomer(fullName,mobile,chosenGender,setStage,data.has('remember'));
      onComplete(result.user,result.profile);
    }catch(error){setError(customerError(error));}
    finally{setBusy(false);submitting.current=false;}
  }
  async function logout(close=true){setBusy(true);setError('');try{await onLogout();if(close)onClose();else{setName('');setPhone('');setGender('');setConsent(false);}}catch(e){setError(customerError(e));}finally{setBusy(false);}}
  async function rememberCurrent(){
    if(!profile||busy)return;
    setBusy(true);setError('');
    try{
      const saved=await keepCustomerSignedIn(profile.uid);
      setRemembered(saved);
      if(!saved)setError('Your browser did not allow persistent sign-in. You can still use this session.');
    }catch(e){setError(customerError(e));}finally{setBusy(false);}
  }
  if(dashboard&&profile)return <CustomerDialog title={`Hi, ${profile.name.trim().split(/\s+/)[0]||profile.name}`} description="Customer Dashboard" onClose={onClose} busy={busy}>
    <div className="tc-dashboard-identity"><CircleUserRound size={36} strokeWidth={1.4}/><strong>{profile.name}</strong></div>
    <dl className="tc-dashboard-details"><div><dt>Full name</dt><dd>{profile.name}</dd></div><div><dt>Mobile number</dt><dd>{profile.phone}</dd></div><div><dt>Gender</dt><dd>{genderLabels[profile.gender]}</dd></div></dl>
    <button type="button" className="tc-secondary" onClick={()=>setHistory(value=>!value)} aria-expanded={history}>{history?'Hide request history':'View request history'}</button>
    {history&&<RequestHistoryList key={profile.uid} uid={profile.uid} scope="customer"/>}
    <p className="tc-note">{remembered?'You are staying signed in on this browser. Sign out before someone else uses this device.':'You are signed in for this session. Keep your login on this device only if it is private.'}</p>
    <button type="button" className="tc-secondary" onClick={()=>void rememberCurrent()} disabled={busy}>{remembered?'Refresh saved sign-in':'Keep me signed in on this device'}</button>
    {error&&<p ref={errorRef} className="tc-error" role="alert">{error}</p>}
    <button type="button" className="tc-secondary" onClick={()=>void logout()} disabled={busy}><LogOut size={17}/> Sign out</button>
  </CustomerDialog>;
  return <CustomerDialog title={profile?'Welcome back':'Welcome to Thaniye'} description="Enter your details to get personalised support." onClose={onClose} busy={busy}>
    <form className="tc-form" onSubmit={submit} noValidate>
      {sessionError&&!error&&!busy&&<p className="tc-note" role="status">{sessionError}</p>}
      <label>Full name<input name="name" value={name} onChange={e=>setName(e.target.value)} autoComplete="name" readOnly={!!profile} required maxLength={80} placeholder="Your full name" pattern={String.raw`.*\S.*`}/></label>
      <label>Mobile number<input name="phone" value={phone} onChange={e=>setPhone(e.target.value)} type="tel" autoComplete="tel" readOnly={!!profile} required placeholder="+91 98765 43210" maxLength={24}/></label>
      <label>Gender<select name="gender" disabled={!!profile} value={gender} onChange={e=>setGender(e.target.value as Gender| '')} required><option value="" disabled>Select gender</option>{Object.entries(genderLabels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
      <label className="tc-consent"><input type="checkbox" name="consent" required checked={consent} onChange={e=>setConsent(e.target.checked)}/><span>I agree to save these details with the authorised Thaniye care team. <a href="/website-upgrade/privacy.html" target="_blank" rel="noreferrer">Privacy policy</a>.</span></label>
      <label className="tc-consent"><input type="checkbox" name="remember" checked={remember} onChange={e=>setRemember(e.target.checked)} disabled={busy}/><span>Keep me signed in on this private device. Uncheck on shared devices.</span></label>
      {error&&<p ref={errorRef} className="tc-error" role="alert">{error}</p>}
      {busy&&<p className="tc-note" role="status" aria-live="polite">{stage}</p>}
      <button className="tc-primary" type="submit" disabled={busy}>{busy?stage:'Continue'}<ArrowRight size={17}/></button>
      {profile&&<button type="button" className="tc-text-button" disabled={busy} onClick={()=>void logout(false)}>Use different details</button>}
      <p className="tc-note">Your number is not verified. On a private device, keep your login to return using the same regular browser. Incognito mode, other browsers, cleared website data or signing out can remove access to this account. Sign out on shared devices.</p>
    </form>
  </CustomerDialog>;
}
