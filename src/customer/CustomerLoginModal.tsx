import {useEffect,useRef,useState,type FormEvent} from 'react';
import type {User} from 'firebase/auth';
import type {CustomerSessionKind} from './useCustomerSession';
import {ArrowRight,CircleUserRound,LogOut,Mail,ArrowLeft} from 'lucide-react';
import {CustomerDialog} from './CustomerDialog';
import {RequestHistoryList} from './RequestHistoryList';
import {saveCustomer,readCustomer,keepCustomerSignedIn,normalizePhone,genderLabels,type Gender,type CustomerProfile} from './customerStore';
import {startOrResumeEmailAccount,loginEmailAccount,loginGoogleAccount,requestPasswordReset,sendCustomerVerification,refreshCustomerVerification,validEmail,validateNewPassword} from './customerAuth';
import {remembersDevice,sessionOnlyDevice} from './rememberDevice';
import {publicCustomerError} from './customerPresentation';

type Props={profile:CustomerProfile|null;user:User|null;dashboard:boolean;sessionKind:CustomerSessionKind;sessionReady:boolean;sessionError?:string;initialNotice?:string;beginOperation:()=>()=>void;onRetrySession:()=>void;onClose:()=>void;onComplete:(user:User,profile:CustomerProfile|null)=>Promise<void>;onLogout:()=>Promise<void>};
type Mode='choice'|'email'|'login'|'create'|'forgot'|'upgrade-choice'|'upgrade';
type Details={name:string;phone:string;gender:Gender;remember:boolean};
type Draft={uid:string;details:Details};
function GoogleMark(){
  return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 48 48" style={{flexShrink:0}}>
    <path fill="#4285F4" d="M43.61 24.46c0-1.36-.12-2.66-.35-3.91H24v7.4h11a9.4 9.4 0 0 1-4.08 6.18v5.13h6.61c3.86-3.55 6.08-8.77 6.08-14.8z"/>
    <path fill="#34A853" d="M24 44c5.51 0 10.13-1.83 13.5-4.74l-6.61-5.13C29.06 35.36 26.72 36 24 36c-5.32 0-9.83-3.59-11.44-8.41H5.74v5.29A20 20 0 0 0 24 44z"/>
    <path fill="#FBBC05" d="M12.56 27.59a12.02 12.02 0 0 1 0-7.18v-5.29H5.74a20 20 0 0 0 0 17.76z"/>
    <path fill="#EA4335" d="M24 12c3 0 5.68 1.02 7.8 3.05l5.85-5.85A19.2 19.2 0 0 0 24 4 20 20 0 0 0 5.74 15.12l6.82 5.29C14.17 15.59 18.68 12 24 12z"/>
  </svg>;
}
export function CustomerLoginModal({profile,user,dashboard,sessionKind,sessionReady,sessionError,initialNotice,beginOperation,onRetrySession,onClose,onComplete,onLogout}:Props){
  const [mode,setMode]=useState<Mode>('choice');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState(initialNotice??'');
  const [stage,setStage]=useState('Please wait…');
  const [remember,setRemember]=useState(()=>!sessionOnlyDevice());
  const [remembered,setRemembered]=useState(()=>remembersDevice());
  const [history,setHistory]=useState(false);
  const [linkConsent,setLinkConsent]=useState(false);
  const [email,setEmail]=useState('');
  const [cooldown,setCooldown]=useState(0);
  const lock=useRef(false);
  const draft=useRef<Draft|null>(null);
  const errorRef=useRef<HTMLParagraphElement>(null);
  const verifyOnReturn=useRef<()=>void>(()=>{});
  // Check only when returning from another tab/app, not on a polling timer.
  // Manual checking remains available on every device.
  useEffect(()=>{
    if(!user||sessionKind!=='unverified')return;
    let away=document.hidden;
    let lastCheck=0;
    const changed=()=>{
      if(document.hidden){away=true;return;}
      if(!away)return;
      away=false;
      const now=Date.now();
      if(now-lastCheck<10000)return;
      lastCheck=now;
      verifyOnReturn.current();
    };
    document.addEventListener('visibilitychange',changed);
    return()=>document.removeEventListener('visibilitychange',changed);
  },[user?.uid,sessionKind]);
  useEffect(()=>{if(error)errorRef.current?.scrollIntoView({block:'nearest',behavior:'auto'});},[error]);
  useEffect(()=>{if(!cooldown)return;const t=window.setTimeout(()=>setCooldown(n=>Math.max(0,n-1)),1000);return()=>window.clearTimeout(t);},[cooldown]);
  const switchMode=(next:Mode)=>{if(lock.current)return;setError('');setNotice('');setMode(next);};
  async function work(task:()=>Promise<void>){
    if(lock.current)return;
    const release=beginOperation();
    lock.current=true;setBusy(true);setError('');setNotice('');setStage('Please wait…');
    try{await task();}catch(e){setError(publicCustomerError(e));}
    finally{lock.current=false;setBusy(false);release();}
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
    await onComplete(result.user,result.profile);
    draft.current=null;
    setMode('choice');
  }
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    if(lock.current)return;
    const data=new FormData(e.currentTarget);
    const creating=mode==='create';
    const upgrading=mode==='upgrade';
    const completing=sessionKind==='verified'&&!profile;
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
      // Keep the password field intact on a failed request. Never persist it
      // to browser storage, state, logs or Firestore.
      let result:Awaited<ReturnType<typeof startOrResumeEmailAccount>>;
      try{
        result=creating||upgrading
          ? await startOrResumeEmailAccount(targetEmail,password,data.has('remember'),upgrading?profile!.uid:null)
          : {...await loginEmailAccount(targetEmail,password,data.has('remember')),resumed:true};
      }catch(e){
        if(creating&&e instanceof Error&&e.message==='Use your existing customer password.'){
          // The submitted password did not authenticate. Use the existing
          // account flow rather than repeatedly prompting for a new password.
          setEmail(targetEmail.trim());setMode('login');
        }
        throw e;
      }
      form.querySelectorAll<HTMLInputElement>('input[type="password"]').forEach(input=>{input.value='';});
      setRemembered(result.durable);
      if(saved)draft.current={uid:result.user.uid,details:saved};
      if(!result.user.emailVerified){
        await onComplete(result.user,null);
        if((creating||upgrading)&&!result.resumed){
          setStage('Sending verification email…');
          setCooldown(60);
          await sendCustomerVerification(result.user.uid);
          setNotice('Verification email requested. Check your inbox and spam folder. After opening the link, return here.');
        }else setNotice('Your existing account is signed in. Check your inbox for the verification link, or request a new one below.');
        return;
      }
      const existing=await readCustomer(result.user);
      if(existing){await onComplete(result.user,existing);draft.current=null;setMode('choice');}
      else if(saved)await finish(saved);
      else await onComplete(result.user,null);
    });
  }
  async function google(legacy=false){
    if(legacy&&(!user?.isAnonymous||!profile||profile.uid!==user.uid||!linkConsent)){
      setError('Please confirm that you want to secure your existing account.');return;
    }
    await work(async()=>{
      setStage('Choose your Google account…');
      let result:Awaited<ReturnType<typeof loginGoogleAccount>>;
      try{result=await loginGoogleAccount(remember,legacy?profile!.uid:null);}
      catch(e){
        const code=(e as {code?:string})?.code;
        if(code==='auth/internal-error'||code==='auth/operation-not-supported-in-this-environment')throw new Error('Google sign-in could not open.');
        throw e;
      }
      setRemembered(result.durable);
      setStage('Opening your account…');
      const existing=await readCustomer(result.user);
      // Existing customers go directly to their own dashboard; a verified new
      // identity must finish the profile form once. Never merge by email/phone.
      await onComplete(result.user,existing);
      draft.current=null;
      setMode('choice');
    });
  }
  async function completeVerified(refreshed:User){
    const existing=await readCustomer(refreshed);
    if(existing){draft.current=null;await onComplete(refreshed,existing);setMode('choice');}
    else if(draft.current?.uid===refreshed.uid)await finish(draft.current.details);
    else await onComplete(refreshed,null);
  }
  async function verify(){
    if(!user||lock.current)return;
    await work(async()=>{
      setStage('Checking email verification…');
      const refreshed=await refreshCustomerVerification(user.uid);
      if(!refreshed.emailVerified){setNotice('Email is not verified yet. Open the verification link in your inbox or spam folder, then try again.');return;}
      await completeVerified(refreshed);
    });
  }
  verifyOnReturn.current=()=>{void verify();};
  async function resend(){
    if(!user||cooldown)return;
    // Cooldown also covers failures to avoid accidental repeated delivery.
    setCooldown(60);
    await work(async()=>{
      setStage('Sending verification email…');
      if(await sendCustomerVerification(user.uid)==='already-verified'){
        const refreshed=await refreshCustomerVerification(user.uid);
        if(refreshed.emailVerified){await completeVerified(refreshed);return;}
      }
      setNotice('Verification email requested. Allow a few minutes, check the displayed email address and spam folder. If it does not arrive, contact Thaniye support.');
    });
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
  const googleButton=(legacy=false)=><button type="button" className="tc-secondary" style={{background:'#fff',color:'#1f1f1f',border:'1px solid #747775',display:'flex',alignItems:'center',justifyContent:'center',gap:12}} disabled={busy||(legacy&&!linkConsent)} onClick={()=>void google(legacy)}><GoogleMark/> Continue with Google</button>;
  const privacy=<a href="/website-upgrade/privacy.html" target="_blank" rel="noreferrer">Privacy policy</a>;
  const profileFields=<>
    <label>First name<input name="name" autoComplete="given-name" required disabled={busy} maxLength={80} defaultValue={draft.current?.details.name??''} placeholder="Your first name"/></label>
    <label>Gender<select name="gender" required disabled={busy} defaultValue={draft.current?.details.gender??''}><option value="" disabled>Select gender</option>{Object.entries(genderLabels).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
    <label>Mobile number<input name="phone" type="tel" autoComplete="tel" required disabled={busy} maxLength={24} defaultValue={draft.current?.details.phone??''} placeholder="+91 98765 43210"/></label>
  </>;
  if(!busy&&!sessionReady&&!user)return <CustomerDialog title="Checking your session" description="Restoring your Thaniye account…" onClose={onClose}>
    <p className="tc-note" role="status">Please wait a moment.</p>
  </CustomerDialog>;
  if(!busy&&sessionError&&!user)return <CustomerDialog title="Account connection" description="We could not restore your account yet." onClose={onClose}>
    {messages}
    <button type="button" className="tc-primary" onClick={onRetrySession}>Retry connection</button>
    <button type="button" className="tc-text-button" onClick={()=>void leaveAccount()}>Sign out of this device</button>
  </CustomerDialog>;
  if(user&&sessionKind==='unverified')return <CustomerDialog title="Verify your email" description="Confirm your email address to protect your account." onClose={onClose} busy={busy}>
    <div className="tc-form"><div className="tc-profile"><Mail size={22}/><strong>{user.email}</strong><small>Open the verification link in your email. Return here when it is verified.</small></div>
      {messages}
      <button type="button" className="tc-primary" onClick={()=>void verify()} disabled={busy}>{busy?stage:'I have verified my email'} <ArrowRight size={17}/></button>
      <button type="button" className="tc-secondary" disabled={busy||cooldown>0} onClick={()=>void resend()}>{cooldown>0?'Resend in '+cooldown+'s':'Send verification email again'}</button>
      <button type="button" className="tc-text-button" onClick={onClose} disabled={busy}>Explore Thaniye for now</button>
      <button type="button" className="tc-text-button" onClick={()=>void leaveAccount()} disabled={busy}>Sign out to use Google instead</button>
      <p className="tc-note">Your mobile number is not SMS-verified. Do not share your password or verification link.</p>
    </div>
  </CustomerDialog>;
  if(user&&sessionKind==='verified'&&!profile)return <CustomerDialog title="Complete your profile" description="Your email is verified. Save your personal details to receive your Care ID." onClose={onClose} busy={busy}>
    <form className="tc-form" onSubmit={submit} noValidate>
      <div className="tc-profile"><small>Verified email</small><strong>{user.email}</strong></div>
      {profileFields}
      <label className="tc-consent"><input name="consent" type="checkbox" required disabled={busy} defaultChecked={!!draft.current}/><span>I agree to save my name, gender, mobile number and verified email with the authorised Thaniye care team. {privacy}.</span></label>
      {rememberField}{messages}
      <button type="submit" className="tc-primary" disabled={busy}>Save profile <ArrowRight size={17}/></button>
      <button type="button" className="tc-text-button" onClick={()=>void leaveAccount()} disabled={busy}>Sign out</button>
    </form>
  </CustomerDialog>;
  if(dashboard&&profile&&mode!=='upgrade'&&mode!=='upgrade-choice')return <CustomerDialog title={'Hi, '+(profile.name.trim().split(/\s+/)[0]||profile.name)} description="Customer Dashboard" onClose={onClose} busy={busy}>
    <div className="tc-dashboard-identity"><CircleUserRound size={36} strokeWidth={1.4}/><strong>{profile.name}</strong></div>
    <dl className="tc-dashboard-details">
      <div><dt>Name</dt><dd>{profile.name}</dd></div><div><dt>Care ID</dt><dd>{profile.careId}</dd></div><div><dt>Mobile number (unverified)</dt><dd>{profile.phone}</dd></div><div><dt>Gender</dt><dd>{genderLabels[profile.gender]}</dd></div><div><dt>Email</dt><dd>{profile.email??'Not linked'}</dd></div>
    </dl>
    {sessionKind==='anonymous'&&<div className="tc-form"><p className="tc-note">Link a Google account or verified email to keep this Care ID and request history accessible on other browsers. Do this before signing out of your original browser.</p><button type="button" className="tc-primary" onClick={()=>{setLinkConsent(false);switchMode('upgrade-choice');}} disabled={busy}>Secure my existing account <ArrowRight size={17}/></button></div>}
    <button type="button" className="tc-secondary" onClick={()=>setHistory(v=>!v)} aria-expanded={history}>{history?'Hide request history':'View request history'}</button>
    {history&&<RequestHistoryList key={profile.uid} uid={profile.uid} scope="customer"/>}
    {messages}
    <details><summary className="tc-text-button">Account settings</summary><div className="tc-form" style={{marginTop:12}}>
      <p className="tc-note">{remembered?'You are staying signed in on this browser. Sign out before sharing this device.':'Your session is active. Enable saved sign-in only on private devices.'}</p>
      <button type="button" className="tc-secondary" onClick={()=>void rememberCurrent()} disabled={busy}>Keep me signed in on this device</button>
      {sessionKind==='anonymous'&&<p className="tc-note">A browser-only account cannot be recovered using its unverified mobile number. Secure your account before signing out.</p>}
      <button type="button" className="tc-secondary" onClick={()=>void leaveAccount()} disabled={busy}><LogOut size={17}/> Sign out of this device</button>
    </div></details>
  </CustomerDialog>;
  if(mode==='upgrade-choice'&&profile&&user?.isAnonymous)return <CustomerDialog title="Secure your account" description="Keep your existing Care ID and request history." onClose={onClose} busy={busy}>
    <div className="tc-form">
      <button type="button" className="tc-text-button" disabled={busy} onClick={()=>switchMode('choice')}><ArrowLeft size={16}/> Back</button>
      <label className="tc-consent"><input type="checkbox" checked={linkConsent} onChange={e=>setLinkConsent(e.target.checked)} disabled={busy}/><span>I agree to link my verified email to my existing profile. {privacy}.</span></label>
      {rememberField}{messages}{googleButton(true)}
      <button type="button" className="tc-primary" disabled={busy} onClick={()=>switchMode('upgrade')}><Mail size={18}/> Continue with email</button>
    </div>
  </CustomerDialog>;
  if(mode==='choice'||mode==='email')return <CustomerDialog title="Welcome to Thaniye" description="Sign in or create your private Thaniye account." onClose={onClose} busy={busy}>
    <div className="tc-form">
      {messages}
      {mode==='choice'?<>
        {rememberField}
        {googleButton()}
        <button type="button" className="tc-primary" disabled={busy} onClick={()=>switchMode('email')}><Mail size={18}/> Continue with email</button>
        <p className="tc-note">New here? We will ask for your name, gender and mobile number once, after Google confirms your email.</p>
      </>:<>
        <button type="button" className="tc-text-button" disabled={busy} onClick={()=>switchMode('choice')}><ArrowLeft size={16}/> Back</button>
        <button type="button" className="tc-primary" disabled={busy} onClick={()=>switchMode('login')}>Login <ArrowRight size={17}/></button>
        <button type="button" className="tc-secondary" disabled={busy} onClick={()=>switchMode('create')}>Create account</button>
        {rememberField}{googleButton()}
      </>}
      {remembersDevice()&&!user&&<p className="tc-note">If you previously used a browser-only account, open Thaniye in that original browser and secure it before starting a new account.</p>}
    </div>
  </CustomerDialog>;
  const title=mode==='forgot'?'Forgot password':mode==='create'?'Create account':mode==='upgrade'?'Secure your account':'Login';
  const isNew=mode==='create'||mode==='upgrade';
  return <CustomerDialog title={title} description={mode==='forgot'?'Enter your email to receive a password reset link.':mode==='upgrade'?'Keep your existing Care ID and history by linking an email.':mode==='create'?'Create your personal Thaniye account.':'Sign in using your existing Thaniye account.'} onClose={onClose} busy={busy}>
    <form key={mode} className="tc-form" onSubmit={submit} noValidate>
      <button type="button" className="tc-text-button" disabled={busy} onClick={()=>switchMode(mode==='forgot'?'login':mode==='upgrade'?'upgrade-choice':'email')}><ArrowLeft size={16}/> Back</button>
      {mode==='create'&&<><button type="button" className="tc-text-button" disabled={busy} onClick={()=>switchMode('login')}>Already have an account? Login</button>{profileFields}</>}
      <label>Email address<input name="email" type="email" autoComplete="email" required disabled={busy} maxLength={254} value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@gmail.com"/></label>
      {mode!=='forgot'&&<label>Password<input name="password" type="password" autoComplete={isNew?'new-password':'current-password'} required disabled={busy} minLength={isNew?8:undefined} maxLength={128} placeholder={isNew?'At least 8 characters':'Your Thaniye password'}/></label>}
      {isNew&&<><label>Confirm password<input name="confirmPassword" type="password" autoComplete="new-password" required disabled={busy} maxLength={128}/></label><p className="tc-note">Create a password for Thaniye. Never enter your Gmail account password here.</p><label className="tc-consent"><input name="consent" type="checkbox" required disabled={busy}/><span>{mode==='upgrade'?'I agree to link my verified email to my existing profile.':'I agree to save my name, gender, mobile number and verified email with the authorised Thaniye care team.'} {privacy}.</span></label></>}
      {mode!=='forgot'&&rememberField}
      {messages}
      <button type="submit" className="tc-primary" disabled={busy}>{busy?stage:mode==='forgot'?'Send reset link':isNew?'Continue to email verification':'Login'} <ArrowRight size={17}/></button>
      {mode==='login'&&<button type="button" className="tc-text-button" onClick={()=>switchMode('forgot')} disabled={busy}>Forgot password?</button>}
      {mode==='forgot'&&<button type="button" className="tc-text-button" onClick={()=>switchMode('login')} disabled={busy}>Back to Login</button>}
    </form>
  </CustomerDialog>;
}
