import {useEffect,useRef,useState,type FormEvent} from 'react';
import type {User} from 'firebase/auth';
import {ArrowRight,CircleUserRound,LogOut,Mail,ArrowLeft} from 'lucide-react';
import {CustomerDialog} from './CustomerDialog';
import {RequestHistoryList} from './RequestHistoryList';
import {saveCustomer,readCustomer,keepCustomerSignedIn,normalizePhone,genderLabels,isPasswordCustomer,type Gender,type CustomerProfile} from './customerStore';
import {registerEmailAccount,loginEmailAccount,requestPasswordReset,sendCustomerVerification,refreshCustomerVerification,validEmail,validateNewPassword} from './customerAuth';
import {remembersDevice,sessionOnlyDevice} from './rememberDevice';
import {publicCustomerError} from './customerPresentation';

type Props={profile:CustomerProfile|null;user:User|null;dashboard:boolean;sessionError?:string;onClose:()=>void;onComplete:(user:User,profile:CustomerProfile|null)=>Promise<void>;onLogout:()=>Promise<void>};
type Mode='choice'|'login'|'create'|'forgot'|'upgrade';
type Details={name:string;phone:string;gender:Gender;remember:boolean};
type Draft={uid:string;details:Details};
export function CustomerLoginModal({profile,user,dashboard,sessionError,onClose,onComplete,onLogout}:Props){
  const [mode,setMode]=useState<Mode>('choice');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [stage,setStage]=useState('Please wait…');
  const [remember,setRemember]=useState(()=>!sessionOnlyDevice());
  const [remembered,setRemembered]=useState(()=>remembersDevice());
  const [history,setHistory]=useState(false);
  const [email,setEmail]=useState('');
  const [cooldown,setCooldown]=useState(0);
  const lock=useRef(false);
  const draft=useRef<Draft|null>(null);
  const errorRef=useRef<HTMLParagraphElement>(null);
  useEffect(()=>{if(error)errorRef.current?.scrollIntoView({block:'nearest',behavior:'auto'});},[error]);
  useEffect(()=>{if(!cooldown)return;const t=window.setTimeout(()=>setCooldown(n=>Math.max(0,n-1)),1000);return()=>window.clearTimeout(t);},[cooldown]);
  const switchMode=(next:Mode)=>{if(lock.current)return;setError('');setNotice('');setMode(next);};
  async function work(task:()=>Promise<void>){
    if(lock.current)return;
    lock.current=true;setBusy(true);setError('');setNotice('');setStage('Please wait…');
    try{await task();}catch(e){setError(publicCustomerError(e));}
    finally{lock.current=false;setBusy(false);}
  }
  function details(data:FormData):Details|null{
    const name=String(data.get('name')??'').trim();
    const gender=String(data.get('gender')??'') as Gender;
    if(!name||name.length>80){setError('Please enter your first name.');return null;}
    if(!Object.hasOwn(genderLabels,gender)){setError('Please select your gender.');return null;}
    let phone:string;
    try{phone=normalizePhone(String(data.get('phone')??''));}
    catch(e){setError(publicCustomerError(e));return null;}
    if(!data.has('consent')){setError('Please agree to the privacy notice to continue.');return null;}
    return {name,gender,phone,remember:data.has('remember')};
  }
  async function finish(saved:Details){
    const result=await saveCustomer(saved.name,saved.phone,saved.gender,setStage,saved.remember);
    draft.current=null;
    await onComplete(result.user,result.profile);
    setMode('choice');
  }
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    if(lock.current)return;
    const data=new FormData(e.currentTarget);
    const creating=mode==='create';
    const upgrading=mode==='upgrade';
    const completing=!!user&&isPasswordCustomer(user)&&user.emailVerified&&!profile;
    if(completing){
      const saved=details(data);if(saved)await work(()=>finish(saved));
      return;
    }
    const targetEmail=String(data.get('email')??email);
    try{validEmail(targetEmail);}catch(e){setError(publicCustomerError(e));return;}
    if(mode==='forgot'){
      await work(async()=>{
        setStage('Sending reset link…');await requestPasswordReset(targetEmail);
        setNotice('If an account exists for this email, a password reset link has been sent. Check your inbox and spam folder. Open the link to choose a new Thaniye password, then return to Login.');
      });
      return;
    }
    const password=String(data.get('password')??'');
    if(!password){setError('Please enter your password.');return;}
    let saved:Details|null=null;
    if(creating||upgrading){
      try{validateNewPassword(password,String(data.get('confirmPassword')??''));}
      catch(e){setError(publicCustomerError(e));return;}
      if(creating){saved=details(data);if(!saved)return;}
      if(upgrading&&(!profile||!user?.isAnonymous||user.uid!==profile.uid||!data.has('consent'))){setError('Please confirm that you want to secure your existing account.');return;}
    }
    const form=e.currentTarget;
    await work(async()=>{
      setStage(creating||upgrading?'Creating your secure account…':'Signing in…');
      const result=creating||upgrading
        ? await registerEmailAccount(targetEmail,password,data.has('remember'),upgrading?profile!.uid:null)
        : await loginEmailAccount(targetEmail,password,data.has('remember'));
      form.querySelectorAll<HTMLInputElement>('input[type="password"]').forEach(input=>{input.value='';});
      setRemembered(result.durable);
      if(saved)draft.current={uid:result.user.uid,details:saved};
      if(!result.user.emailVerified){
        await onComplete(result.user,null);
        if(creating||upgrading){
          setStage('Sending verification email…');
          await sendCustomerVerification(result.user.uid);setCooldown(60);
          setNotice('Verification email sent. Open the link in your inbox, then select I have verified my email.');
        }else setNotice('Verify your email to access your account. You can request another verification email below.');
        return;
      }
      const existing=await readCustomer(result.user);
      await onComplete(result.user,existing);
      if(existing){draft.current=null;setMode('choice');}
      else if(saved)await finish(saved);
    });
  }
  async function verify(){
    if(!user)return;
    await work(async()=>{
      setStage('Checking email verification…');
      const refreshed=await refreshCustomerVerification(user.uid);
      if(!refreshed.emailVerified){setNotice('Email is not verified yet. Open the verification link in your inbox or spam folder, then try again.');return;}
      const existing=await readCustomer(refreshed);
      if(existing){draft.current=null;await onComplete(refreshed,existing);setMode('choice');}
      else if(draft.current?.uid===refreshed.uid)await finish(draft.current.details);
      else await onComplete(refreshed,null);
    });
  }
  async function resend(){
    if(!user||cooldown)return;
    // Cooldown also covers failures to avoid accidental repeated delivery.
    setCooldown(60);
    await work(async()=>{setStage('Sending verification email…');await sendCustomerVerification(user.uid);setNotice('Verification email sent. Check your inbox and spam folder.');});
  }
  async function leaveAccount(){
    await work(async()=>{await onLogout();draft.current=null;setMode('choice');onClose();});
  }
  async function rememberCurrent(){
    if(!profile)return;
    await work(async()=>{const ok=await keepCustomerSignedIn(profile.uid);setRemembered(ok);setNotice(ok?'Saved sign-in enabled on this device.':'This browser only supports temporary sign-in. Your email account can still be accessed by logging in again.');});
  }
  const messages=<>{sessionError&&!error&&!busy&&<p className="tc-note" role="status">{sessionError}</p>}{error&&<p ref={errorRef} className="tc-note" role="alert">{error}</p>}{notice&&<p className="tc-note" role="status">{notice}</p>}{busy&&<p className="tc-note" role="status" aria-live="polite">{stage}</p>}</>;
  const rememberField=<label className="tc-consent"><input type="checkbox" name="remember" checked={remember} onChange={e=>setRemember(e.target.checked)} disabled={busy}/><span>Keep me signed in on this private device. Uncheck on a shared device.</span></label>;
  const privacy=<a href="/website-upgrade/privacy.html" target="_blank" rel="noreferrer">Privacy policy</a>;
  const profileFields=<>
    <label>First name<input name="name" autoComplete="given-name" required maxLength={80} defaultValue={draft.current?.details.name??''} placeholder="Your first name"/></label>
    <label>Gender<select name="gender" required defaultValue={draft.current?.details.gender??''}><option value="" disabled>Select gender</option>{Object.entries(genderLabels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
    <label>Mobile number<input name="phone" type="tel" autoComplete="tel" required maxLength={24} defaultValue={draft.current?.details.phone??''} placeholder="+91 98765 43210"/></label>
  </>;
  if(user&&isPasswordCustomer(user)&&!user.emailVerified)return <CustomerDialog title="Verify your email" description="Confirm your email address to protect your account." onClose={onClose} busy={busy}>
    <div className="tc-form"><div className="tc-profile"><Mail size={22}/><strong>{user.email}</strong><small>Open the verification link sent by Thaniye's authentication service.</small></div>
      {messages}
      <button type="button" className="tc-primary" onClick={()=>void verify()} disabled={busy}>I have verified my email <ArrowRight size={17}/></button>
      <button type="button" className="tc-secondary" disabled={busy||cooldown>0} onClick={()=>void resend()}>{cooldown>0?'Resend in '+cooldown+'s':'Send verification email again'}</button>
      <button type="button" className="tc-text-button" onClick={()=>void leaveAccount()} disabled={busy}>Sign out</button>
      <p className="tc-note">Your mobile number is not SMS-verified. Do not share your password or verification link.</p>
    </div>
  </CustomerDialog>;
  if(user&&isPasswordCustomer(user)&&user.emailVerified&&!profile)return <CustomerDialog title="Complete your profile" description="Your email is verified. Save your personal details to receive your Care ID." onClose={onClose} busy={busy}>
    <form className="tc-form" onSubmit={submit} noValidate>
      <div className="tc-profile"><small>Verified email</small><strong>{user.email}</strong></div>
      {profileFields}
      <label className="tc-consent"><input name="consent" type="checkbox" required/><span>I agree to save my name, gender, mobile number and verified email with the authorised Thaniye care team. {privacy}.</span></label>
      {rememberField}{messages}
      <button type="submit" className="tc-primary" disabled={busy}>Save profile <ArrowRight size={17}/></button>
      <button type="button" className="tc-text-button" onClick={()=>void leaveAccount()} disabled={busy}>Sign out</button>
    </form>
  </CustomerDialog>;
  if(dashboard&&profile&&mode!=='upgrade')return <CustomerDialog title={'Hi, '+(profile.name.trim().split(/\s+/)[0]||profile.name)} description="Customer Dashboard" onClose={onClose} busy={busy}>
    <div className="tc-dashboard-identity"><CircleUserRound size={36} strokeWidth={1.4}/><strong>{profile.name}</strong></div>
    <dl className="tc-dashboard-details">
      <div><dt>Name</dt><dd>{profile.name}</dd></div><div><dt>Care ID</dt><dd>{profile.careId}</dd></div><div><dt>Mobile number (unverified)</dt><dd>{profile.phone}</dd></div><div><dt>Gender</dt><dd>{genderLabels[profile.gender]}</dd></div><div><dt>Email</dt><dd>{profile.email??'Not linked'}</dd></div>
    </dl>
    {user?.isAnonymous&&<div className="tc-form"><p className="tc-note">Add an email and password to keep this Care ID and request history accessible on other browsers. Do this before signing out of your original browser.</p><button type="button" className="tc-primary" onClick={()=>switchMode('upgrade')} disabled={busy}>Secure my existing account <ArrowRight size={17}/></button></div>}
    <button type="button" className="tc-secondary" onClick={()=>setHistory(v=>!v)} aria-expanded={history}>{history?'Hide request history':'View request history'}</button>
    {history&&<RequestHistoryList key={profile.uid} uid={profile.uid} scope="customer"/>}
    {messages}
    <details><summary className="tc-text-button">Account settings</summary><div className="tc-form" style={{marginTop:12}}>
      <p className="tc-note">{remembered?'You are staying signed in on this browser. Sign out before sharing this device.':'Your session is active. Enable saved sign-in only on private devices.'}</p>
      <button type="button" className="tc-secondary" onClick={()=>void rememberCurrent()} disabled={busy}>Keep me signed in on this device</button>
      {user?.isAnonymous&&<p className="tc-note">A browser-only account cannot be recovered using its unverified mobile number. Secure your account before signing out.</p>}
      <button type="button" className="tc-secondary" onClick={()=>void leaveAccount()} disabled={busy}><LogOut size={17}/> Sign out of this device</button>
    </div></details>
  </CustomerDialog>;
  if(mode==='choice')return <CustomerDialog title="Welcome to Thaniye" description="Sign in or create your private Thaniye account." onClose={onClose} busy={busy}>
    <div className="tc-form">
      {messages}
      <button type="button" className="tc-primary" disabled={busy} onClick={()=>switchMode('login')}>Login <ArrowRight size={17}/></button>
      <button type="button" className="tc-secondary" disabled={busy} onClick={()=>switchMode('create')}>Create account</button>
      {remembersDevice()&&!user&&<p className="tc-note">If you previously used a browser-only account, open Thaniye in that original browser and secure it with email before starting a new account.</p>}
    </div>
  </CustomerDialog>;
  const title=mode==='forgot'?'Forgot password':mode==='create'?'Create account':mode==='upgrade'?'Secure your account':'Login';
  const isNew=mode==='create'||mode==='upgrade';
  return <CustomerDialog title={title} description={mode==='forgot'?'Enter your email to receive a password reset link.':mode==='upgrade'?'Keep your existing Care ID and history by linking an email.':mode==='create'?'Create your personal Thaniye account.':'Sign in using your existing Thaniye account.'} onClose={onClose} busy={busy}>
    <form className="tc-form" onSubmit={submit} noValidate>
      <button type="button" className="tc-text-button" disabled={busy} onClick={()=>switchMode(mode==='forgot'?'login':'choice')}><ArrowLeft size={16}/> Back</button>
      {mode==='create'&&profileFields}
      <label>Email address<input name="email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@gmail.com"/></label>
      {mode!=='forgot'&&<label>Password<input name="password" type="password" autoComplete={isNew?'new-password':'current-password'} required minLength={isNew?8:undefined} maxLength={128} placeholder={isNew?'At least 8 characters':'Your Thaniye password'}/></label>}
      {isNew&&<><label>Confirm password<input name="confirmPassword" type="password" autoComplete="new-password" required maxLength={128}/></label><p className="tc-note">Create a password for Thaniye. Never enter your Gmail account password here.</p><label className="tc-consent"><input name="consent" type="checkbox" required/><span>{mode==='upgrade'?'I agree to link my verified email to my existing profile.':'I agree to save my name, gender, mobile number and verified email with the authorised Thaniye care team.'} {privacy}.</span></label></>}
      {mode!=='forgot'&&rememberField}
      {messages}
      <button type="submit" className="tc-primary" disabled={busy}>{busy?stage:mode==='forgot'?'Send reset link':isNew?'Continue to email verification':'Login'} <ArrowRight size={17}/></button>
      {mode==='login'&&<button type="button" className="tc-text-button" onClick={()=>switchMode('forgot')} disabled={busy}>Forgot password?</button>}
      {mode==='forgot'&&<button type="button" className="tc-text-button" onClick={()=>switchMode('login')} disabled={busy}>Back to Login</button>}
    </form>
  </CustomerDialog>;
}
