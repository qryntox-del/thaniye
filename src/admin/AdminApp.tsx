import { useEffect, useRef, useState, type FormEvent } from 'react';
import {InlineDeleteAction} from './InlineDeleteAction';
import {useInlineConfirmation,InlineConfirmAction} from './InlineConfirmation';
import {
  onAuthStateChanged, signInWithEmailAndPassword, signOut,
  type User,
} from 'firebase/auth';
import { Plus, Search, RefreshCw, Pencil, Archive, UsersRound, Layers3, ShieldCheck, ArrowLeft, LogOut, Image, Settings2, LayoutDashboard, MessageCircle, Menu, X, Sprout, ExternalLink, CircleUserRound, LockKeyhole, Loader2, Eye, EyeOff } from 'lucide-react';
import { auth } from '../lib/firebase';
import { SERVICES_DATA } from '../data/services';
import {
  emptyProfile, validateProfile, validateService,
  type ProfileFields, type ProfileRecord, type PublicationStatus, type ServiceRecord,
} from './directorySchema';
import { requireAdmin, loadAdminDirectory, saveProfile, saveService, deleteProfile } from './directoryFirestore';
import type { ServiceId } from '../types/consultation';
import { PhotoPicker } from './PhotoPicker';
import { MediaManager, SiteEditor } from './MediaManager';
import type { PreparedMedia } from './mediaSchema';
import {DashboardOverview, EnquiryManager} from './DashboardOverview';
import {ContactSettings} from './ContactSettings';
import {CustomerRecords} from './CustomerRecords';
import {withDeadline} from '../integrations/publicRequest';

const fixedEmail = (import.meta.env.VITE_FIREBASE_ADMIN_EMAIL || '').trim();
const availability = [
  ['by-appointment', 'By appointment'],
  ['available', 'Accepting enquiries'],
  ['unavailable', 'Currently unavailable'],
] as const;

function friendly(error: unknown) {
  const e = error as { code?: string; message?: string } | undefined;
  if (e?.code === 'permission-denied') return 'Permission denied. Check the Phase 4C Firestore rules and your active administrator role.';
  if (e?.code === 'unavailable' || e?.code === 'auth/network-request-failed') return 'Could not connect. Check your internet connection and try again.';
  if (e?.code?.startsWith('auth/')) return 'Sign-in failed. Check your credentials, account and Firebase configuration.';
  if (e?.code) return 'Firebase operation failed (' + e.code + '). No success has been confirmed.';
  return e?.message || 'Something went wrong. Try again.';
}

function Login({ message, verifying }: { message: string; verifying: boolean }) {
  const [note, setNote] = useState(message);
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const submitting = useRef(false);
  const locked = busy || verifying;
  useEffect(() => { setNote(message); }, [message]);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || verifying) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const password = String(data.get('password') || '');
    const field = form.elements.namedItem('password') as HTMLInputElement | null;
    if (field) field.value = '';
    submitting.current = true;
    setBusy(true);
    setShowPassword(false);
    setNote('');
    try {
      // Persistence was set during Firebase initialization, once.
      await signInWithEmailAndPassword(auth, fixedEmail || String(data.get('email') || '').trim(), password);
      // Keep this form locked until role verification finishes. The auth
      // observer owns the transition to the authorized workspace.
    } catch (error) {
      setNote(friendly(error));
      setBusy(false);
      submitting.current = false;
    }
  }
  return <div className="tf-login" aria-busy={locked}>
    <div className="tf-icon"><LockKeyhole size={24} aria-hidden="true" /></div>
    <h1>Admin sign in</h1>
    <p>Manage your Thaniye workspace.</p>
    <form onSubmit={submit}>
      {!fixedEmail && <label>Admin email<input name="email" type="email" autoComplete="username" placeholder="you@example.com" required disabled={locked} /></label>}
      <label>Password<span className="tf-password-field"><input name="password" type={showPassword?'text':'password'} autoComplete="current-password" placeholder="Enter password" required disabled={locked}/><button type="button" className="tf-password-toggle" disabled={locked} aria-label={showPassword?'Hide password':'Show password'} onClick={()=>setShowPassword(v=>!v)}>{showPassword?<EyeOff size={18}/>:<Eye size={18}/>}</button></span></label>
      <button disabled={locked} type="submit" className="tf-sign-in">{locked&&<Loader2 className="tf-spinner" size={18} aria-hidden="true"/>}{verifying?'Checking access…':busy?'Signing in…':'Sign in'}</button>
      {note&&<p className="tf-login-error" role="alert">{note}</p>}
      {locked&&<p className="tf-login-status" role="status">Please wait while Firebase verifies your account.</p>}
    </form>
    <div className="tf-login-footer"><ShieldCheck size={15} aria-hidden="true"/> Authorized administrators only</div>
  </div>;
}

function ProfileEditor({ record, onCancel, onSaved }: {
  record: ProfileRecord | null; onCancel: () => void; onSaved: (message: string) => Promise<void>;
}) {
  const confirmation=useInlineConfirmation();
  const [fields, setFields] = useState<ProfileFields>(() => record ? { ...record } : emptyProfile());
  const [photo, setPhoto] = useState<PreparedMedia | null | undefined>(undefined);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const change = <K extends keyof ProfileFields>(key: K, value: ProfileFields[K]) =>
    setFields(previous => ({ ...previous, [key]: value }));
  const number = (value: string) => value === '' ? null : Number(value);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || photoBusy || confirmation.pending) return;
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const status: PublicationStatus = submitter?.value === 'published' ? 'published' : 'draft';
    const candidate = { ...fields, status };
    const errors = validateProfile(candidate);
    if (errors.length) { setNote(errors.join(' ')); return; }
    if (status === 'published' && !await confirmation.ask('Publish this verified profile and approved fee publicly on THANIYE?','Publish profile')) return;
    if (record?.status === 'published' && status === 'draft' && !await confirmation.ask('Save as a private draft and remove this profile from the public website?','Unpublish')) return;
    setBusy(true); setNote('Saving to Firestore…');
    try {
      await saveProfile(candidate, record?.id, record?.revision ?? 0, photo);
      await onSaved(status === 'published' ? 'Profile published. Public visitors can see it on refresh.' : 'Private draft saved.');
    } catch (error) { setNote(friendly(error)); }
    finally { setBusy(false); }
  }
  return <section className="tf-panel tf-editor" aria-labelledby="tf-edit-heading">
    <div className="tf-top"><div><h2 id="tf-edit-heading">{record ? 'Edit consultant' : 'Add consultant'}</h2><p>Use details approved by the consultant. Do not enter client notes or private records.</p></div>
      <button type="button" className="tf-secondary" disabled={busy||confirmation.pending} onClick={onCancel}><ArrowLeft size={16}/> Back to list</button>
    </div>
    <form onSubmit={submit}>
      <fieldset disabled={busy||confirmation.pending} className="tf-fieldset">
        <PhotoPicker existing={record?.photoUrl} revision={record?.revision} value={photo} onBusy={setPhotoBusy} onChange={value=>{setPhoto(value);if(value===null)change('photoUrl','');change('publicationConsent',false);}} />
        <div className="tf-form-grid tf-basic-fields">
          <label>Full name<input required minLength={2} maxLength={100} value={fields.fullName} onChange={e=>change('fullName', e.target.value)} /></label>
          <label>Specialisation<input required minLength={2} maxLength={140} value={fields.specialization} onChange={e=>change('specialization', e.target.value)} /></label>
        </div>
        <fieldset className="tf-checks tf-service-checks"><legend>Service category</legend>{SERVICES_DATA.map(s=><label className="tf-check" key={s.id}><input type="checkbox" checked={fields.serviceIds.includes(s.id)} onChange={e=>change('serviceIds',e.target.checked?[...fields.serviceIds,s.id]:fields.serviceIds.filter(id=>id!==s.id))}/>{s.title}</label>)}</fieldset>
        <div className="tf-form-grid">
          <label className="tf-wide">Qualifications<textarea rows={2} maxLength={1000} placeholder="One qualification per line" value={fields.qualificationsText} onChange={e=>change('qualificationsText',e.target.value)} /></label>
          <label className="tf-wide">About consultant<textarea rows={3} maxLength={1200} value={fields.bio} onChange={e=>change('bio',e.target.value)} /></label>
          <label>Session fee (₹)<input type="number" min={0} max={100000} step={1} placeholder="Confirm later" value={fields.feeInr??''} onChange={e=>change('feeInr',number(e.target.value))}/></label>
          <label>Availability<select value={fields.availabilityStatus} onChange={e=>change('availabilityStatus',e.target.value as ProfileFields['availabilityStatus'])}>{availability.map(([v,l])=><option value={v} key={v}>{l}</option>)}</select></label>
        </div>
        <details className="tf-optional"><summary>More details (optional)</summary><div className="tf-form-grid">
          <label>Languages (one per line)<textarea rows={2} maxLength={300} value={fields.languagesText} onChange={e=>change('languagesText', e.target.value)}/></label>
          <label>Experience (years)<input type="number" min={0} max={80} step={1} value={fields.experienceYears??''} onChange={e=>change('experienceYears',number(e.target.value))}/></label>
          <label>Session duration (minutes)<input type="number" min={5} max={240} step={1} value={fields.durationMinutes??''} onChange={e=>change('durationMinutes',number(e.target.value))}/></label>
          <label>Display order<input type="number" min={0} max={9999} step={1} value={fields.sortOrder} onChange={e=>change('sortOrder',e.target.value===''?0:Number(e.target.value))}/></label>
        </div></details>
        <fieldset className="tf-checks"><legend>Publication approval</legend>
          <label className="tf-check"><input type="checkbox" checked={fields.verified} onChange={e=>change('verified',e.target.checked)}/> Qualifications and scope verified.</label>
          <label className="tf-check"><input type="checkbox" checked={fields.publicationConsent} onChange={e=>change('publicationConsent',e.target.checked)}/> Approved to publish this profile and photo.</label>
          <p>Both confirmations are required to publish. All enquiries use the official THANIYE number.</p>
        </fieldset>
        <div className="tf-actions">
          <button type="submit" disabled={photoBusy} value="draft" className="tf-secondary">{record?.status==='published' ? 'Save draft & unpublish' : 'Save as draft'}</button>
          <button type="submit" disabled={photoBusy} value="published"><ShieldCheck size={17}/> {record?.status==='published' ? 'Publish changes' : 'Publish profile'}</button>
        </div>
      </fieldset>
      {confirmation.panel}
      <p className="tf-message" role="status">{note}</p>
    </form>
  </section>;
}

function ServiceEditor({ id, record, onSaved }: { id: ServiceId; record?: ServiceRecord; onSaved: (message: string) => Promise<void> }) {
  const confirmation=useInlineConfirmation();
  const original = SERVICES_DATA.find(service => service.id === id)!;
  const [summary, setSummary] = useState(record?.summary ?? original.summary);
  const [topics, setTopics] = useState(record?.focusAreasText ?? original.focusAreas.join('\n'));
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy||confirmation.pending) return;
    const errors = validateService({summary, focusAreasText: topics});
    if (errors.length) { setNote(errors.join(' ')); return; }
    if (!await confirmation.ask('Publish these service topics and summary to the website?','Publish changes')) return;
    setBusy(true); setNote('Saving…');
    try {
      await saveService(id, {summary,focusAreasText:topics}, record?.revision ?? 0);
      await onSaved('Service content updated. Refresh the public website.');
    } catch (error) { setNote(friendly(error)); }
    finally { setBusy(false); }
  }
  return <section className="tf-panel tf-editor">
    <h2>{original.title}</h2><p>Update approved public descriptions and support topics. The three main categories and safety scope notes remain intact.</p>
    <form onSubmit={submit}>
      <fieldset disabled={busy||confirmation.pending} className="tf-fieldset">
        <label>Public summary<textarea rows={3} required maxLength={350} value={summary} onChange={e=>setSummary(e.target.value)} /></label>
        <label>Support topics (one per line)<textarea rows={9} required maxLength={1800} value={topics} onChange={e=>setTopics(e.target.value)} /></label>
        <div className="tf-actions"><button type="button" className="tf-secondary" onClick={()=>{setSummary(original.summary);setTopics(original.focusAreas.join('\n'));setNote('Default text loaded. Save to publish it.');}}>Load original text</button><button type="submit">Save public content</button></div>
      </fieldset>
      {confirmation.panel}
      <p className="tf-message" role="status">{note}</p>
    </form>
  </section>;
}

type DashboardTab='overview'|'enquiries'|'customers'|'support-requests'|'profiles'|'services'|'gallery'|'settings';
const navigation=[{id:'overview',label:'Dashboard',icon:LayoutDashboard},{id:'enquiries',label:'Enquiries',icon:MessageCircle},{id:'customers',label:'Customer Details',icon:CircleUserRound},{id:'support-requests',label:'Support requests',icon:MessageCircle},{id:'profiles',label:'Consultants',icon:UsersRound},{id:'services',label:'Services',icon:Layers3},{id:'gallery',label:'Gallery',icon:Image},{id:'settings',label:'Settings',icon:Settings2}] as const;
const navGroups=[
  {label:'Workspace', ids:['overview','enquiries','customers','support-requests']},
  {label:'Directory', ids:['profiles','services']},
  {label:'Website', ids:['gallery','settings']},
] as const;
function Workspace({ user,back,leave,logout,signingOut,authNote }: { user: User;back:string;leave:(e:React.MouseEvent<HTMLAnchorElement>)=>void;logout:()=>void;signingOut:boolean;authNote:string }) {
  const [profiles, setProfiles] = useState<ProfileRecord[]>([]);
  const [services, setServices] = useState<ServiceRecord[]>([]);
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [note, setNote] = useState('');
  const [tab,setTab]=useState<DashboardTab>('overview');
  const [sidebarOpen,setSidebarOpen]=useState(false);
  const pageTitle=navigation.find(n=>n.id===tab)?.label??'Overview';
  function navigate(next:DashboardTab){
    if(editor||working)return;
    setTab(next);setSidebarOpen(false);
    window.scrollTo({top:0,behavior:'instant'});
  }
  useEffect(()=>{
    if(!sidebarOpen)return;
    const close=(e:KeyboardEvent)=>{if(e.key==='Escape')setSidebarOpen(false);};
    window.addEventListener('keydown',close);return()=>window.removeEventListener('keydown',close);
  },[sidebarOpen]);
  const [editor, setEditor] = useState<ProfileRecord | 'new' | null>(null);
  const [serviceId, setServiceId] = useState<ServiceId>(SERVICES_DATA[0].id);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<PublicationStatus|'all'>('all');
  const [working, setWorking] = useState(false);
  const generation = useRef(0);
  async function refresh(message = '') {
    const g = ++generation.current;
    setLoading(true);
    try {
      const data = await loadAdminDirectory();
      if (g !== generation.current) return;
      setProfiles(data.profiles); setServices(data.services); setReady(true);
      setNote([message, data.invalidCount ? data.invalidCount+' invalid records were skipped. Review them in the Firebase console before making changes.' : ''].filter(Boolean).join(' '));
    } catch (error) {
      if (g !== generation.current) return;
      setReady(false); setProfiles([]); setServices([]);
      setNote(friendly(error));
    } finally { if (g === generation.current) setLoading(false); }
  }
  useEffect(() => {
    void refresh();
    return () => { generation.current++; };
  }, [user.uid]);
  async function archive(record: ProfileRecord) {
    if (working) return;
    setWorking(true);
    try {
      await saveProfile({...record,status:'archived'},record.id,record.revision);
      await refresh('Profile archived and removed from public listings.');
    } catch(error){ setNote(friendly(error)); }
    finally {setWorking(false);}
  }
  async function remove(record:ProfileRecord){
    if(working)return;
    setWorking(true);
    try{await deleteProfile(record);await refresh('Consultant permanently deleted.');}
    catch(error){setNote(friendly(error));}
    finally{setWorking(false);}
  }
  async function saved(message: string) {
    setEditor(null);
    await refresh(message);
  }
  const visible = profiles.filter(record => (status==='all'||record.status===status) &&
    [record.fullName,record.specialization,record.qualificationsText].join(' ').toLowerCase().includes(search.trim().toLowerCase()));
  const service = services.find(s=>s.id===serviceId);
  return <div className="td-shell">
    {sidebarOpen&&<button type="button" className="td-overlay" aria-label="Close menu" onClick={()=>setSidebarOpen(false)}/>}
    <aside id="td-sidebar" className={'td-sidebar'+(sidebarOpen?' td-sidebar-open':'')} aria-label="Dashboard navigation">
      <div className="td-brand-row"><span className="td-brand-mark"><Sprout size={23}/></span><div><strong>Thaniye</strong><small>Admin workspace</small></div><button className="td-menu-close" type="button" aria-label="Close navigation" onClick={()=>setSidebarOpen(false)}><X size={20}/></button></div>
      <nav className="td-nav td-nav-simple" aria-label="Administration">
        {navGroups.map(group=><div className="td-nav-group" key={group.label}><span className="td-nav-label">{group.label}</span>{group.ids.map(id=>{const n=navigation.find(item=>item.id===id)!;return <button key={n.id} type="button" className={tab===n.id?'td-nav-active':''} aria-current={tab===n.id?'page':undefined} disabled={!!editor||working} onClick={()=>navigate(n.id)}><n.icon size={19} aria-hidden="true"/><span>{n.label}</span></button>;})}</div>)}
      </nav>
      <div className="td-sidebar-bottom"><div className="td-admin-profile"><span className="td-admin-avatar"><CircleUserRound size={23}/></span><div><strong>Administrator</strong><small>Signed in</small></div></div><a className="td-exit-link" href={back} onClick={leave}><ExternalLink size={17}/> View website</a><button type="button" disabled={signingOut} className="td-logout" onClick={logout}><LogOut size={17}/> Sign out</button></div>
    </aside>
    <div className="td-main">
      <header className="td-topbar"><div className="td-breadcrumb"><button type="button" className="td-mobile-menu" aria-expanded={sidebarOpen} aria-controls="td-sidebar" aria-label="Open navigation" onClick={()=>setSidebarOpen(v=>!v)}><Menu size={22}/></button><strong>{pageTitle}</strong></div><div className="td-topbar-right"><a className="td-topbar-exit" href={back} onClick={leave} aria-label="View website"><ExternalLink size={16}/><span>View website</span></a></div></header>
      <div className="td-content">
      {authNote&&<p className="td-data-note td-warning" role="alert">{authNote}</p>}
      {tab!=='overview'&&tab!=='enquiries'&&<div className="td-greeting"><div><h1>{pageTitle}</h1><p>{tab==='profiles'?'Manage the THANIYE consultant directory.':tab==='gallery'?'Manage approved photos and public resources.':tab==='settings'?'Manage the official contact and account access.':tab==='services'?'Update services and consultant fees.':''}</p></div>{(tab==='profiles'||tab==='services')&&<button className="tf-secondary" type="button" disabled={loading||working||editor!==null} onClick={()=>void refresh('Directory refreshed.')}><RefreshCw size={16}/> Refresh</button>}</div>}
      {(tab==='profiles'||tab==='services')&&(note||loading)&&<p className="tf-message tf-alert" role="status">{loading?'Loading…':note}</p>}
      {(tab==='profiles'||tab==='services')&&!ready&&!loading&&<section className="tf-panel"><h2>Directory access unavailable</h2><p>{note||'Check your administrator role and Firestore rules.'}</p><button onClick={()=>void refresh()} type="button">Retry connection</button></section>}
      {tab==='overview'&&<DashboardOverview onNavigate={navigate} publishedConsultants={ready&&!loading?profiles.filter(p=>p.status==='published').length:null} directoryLoading={loading}/>}
      {tab==='enquiries'&&<EnquiryManager/>}
      {tab==='customers'&&<CustomerRecords key='customers' mode='customers' profiles={profiles}/>}
      {tab==='support-requests'&&<CustomerRecords key='support-requests' mode='requests' profiles={profiles}/>}
      {ready&&<> 
      {tab==='profiles' && (editor ? <ProfileEditor key={editor==='new'?'new':editor.id+':'+editor.revision} record={editor==='new'?null:editor} onCancel={()=>setEditor(null)} onSaved={saved}/> :
        <section className="tf-panel">
          <div className="tf-top"><div><h2>Consultants</h2><p>Add, edit, archive or delete consultant profiles. Archive to keep a record without showing it publicly.</p></div><button type="button" disabled={working||loading} onClick={()=>setEditor('new')}><Plus size={18}/> Add consultant</button></div>
          <div className="tf-filter-row"><label><span><Search size={15}/> Search</span><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Name or specialisation"/></label><label>Status<select value={status} onChange={e=>setStatus(e.target.value as PublicationStatus|'all')}><option value="all">All statuses</option><option value="published">Published</option><option value="draft">Draft</option><option value="archived">Archived</option></select></label></div>
          {visible.length===0 ? <div className="tf-empty"><UsersRound size={32}/><h3>{profiles.length?'No matching consultants':'No consultants added yet'}</h3><p>{profiles.length?'Try another search or filter.':'Add an approved consultant to get started.'}</p></div> :
          <ul className="tf-list">{visible.map(record=><li key={record.id}><div className="tf-list-main"><span className={'tf-status tf-'+record.status}>{record.status}</span><h3>{record.fullName}</h3><p>{record.specialization} · {availability.find(([v])=>v===record.availabilityStatus)?.[1]}</p><small>{record.feeInr===null?'Fee not set':new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(record.feeInr)}{record.durationMinutes!==null?' / '+record.durationMinutes+' min':''}</small></div><div className="tf-actions"><button type="button" className="tf-secondary" disabled={working||loading} onClick={()=>setEditor(record)}><Pencil size={15}/> Edit</button>{record.status!=='archived'&&<InlineConfirmAction key={'archive-'+record.id+':'+record.revision} disabled={working||loading} label="Archive" message={'Archive '+record.fullName+'? The record is retained and hidden from the website.'} onConfirm={()=>archive(record)}><Archive size={15}/> Archive</InlineConfirmAction>}<InlineDeleteAction key={record.id+':'+record.revision} disabled={working||loading} label={'Delete consultant '+record.fullName} message="Delete this profile and uploaded photo? Permanent. Archive instead if it has bookings." onDelete={()=>remove(record)}/></div></li>)}</ul>}
        </section>)}
      {tab==='services'&&<div className="tf-service-stack"><section className="tf-panel tf-service-picker-panel"><label>Choose service<select value={serviceId} onChange={e=>setServiceId(e.target.value as ServiceId)}>{SERVICES_DATA.map(s=><option key={s.id} value={s.id}>{s.title}</option>)}</select></label></section><ServiceEditor key={serviceId+':'+(service?.revision??0)} id={serviceId} record={service} onSaved={saved}/></div>}
      </>}
      {tab==='gallery'&&<MediaManager/>}
      {tab==='settings'&&<div className="td-settings-stack"><ContactSettings/><details className="tf-panel tf-settings-disclosure"><summary>Website content</summary><SiteEditor/></details></div>}
      </div>
    </div>
  </div>;
}

export function AdminApp() {
  const [state, setState] = useState<'loading'|'login'|'verifying'|'authorized'|'error'>('loading');
  const [user, setUser] = useState<User|null>(null);
  const [note, setNote] = useState('');
  const [retry, setRetry] = useState(0);
  const [signingOut,setSigningOut] = useState(false);
  const back = new URL(location.href);
  back.searchParams.delete('thaniye-admin'); back.hash='';
  useEffect(() => {
    let mounted = true;
    let generation = 0;
    const unsubscribe = onAuthStateChanged(auth, async current => {
      const g = ++generation;
      if (!current) { if(mounted){setUser(null);setState('login');}return; }
      setState('verifying');
      try {
        await withDeadline(requireAdmin(),12000);
        if (mounted && g===generation) {setUser(current);setNote('');setState('authorized');}
      } catch(error) {
        if (mounted && g===generation) {setUser(null);setNote(error instanceof Error&&error.message==='Public request timed out'?'Access verification timed out. Check your connection and retry.':friendly(error));setState('error');}
      }
    }, () => {if(mounted){setNote('Authentication could not initialize. Check Firebase setup.');setState('error');}});
    return ()=>{mounted=false;generation++;unsubscribe();};
  },[retry]);
  async function logout() {
    setSigningOut(true);
    try {await signOut(auth);setUser(null);setState('login');setNote('');}
    catch(error){setNote(friendly(error));}
    finally{setSigningOut(false);}
  }
  async function leave(event: React.MouseEvent<HTMLAnchorElement>) {
    event.preventDefault();
    if(signingOut)return;
    setSigningOut(true);
    try {await signOut(auth); location.assign(back.href);}
    catch(error){setNote(friendly(error));setSigningOut(false);}
  }
  if(state==='authorized'&&user)return <Workspace key={user.uid} user={user} back={back.href} leave={leave} logout={()=>void logout()} signingOut={signingOut} authNote={note}/>;
  return <div className="tf-auth-shell">
    <header className="tf-header"><a className="tf-brand" href={back.href} onClick={leave}><span className="td-brand-mark"><Sprout size={22} aria-hidden="true"/></span><span>Thaniye<small>Admin workspace</small></span></a><div className="tf-header-actions"><a className="tf-back" href={back.href} onClick={leave}><ArrowLeft size={16}/> Back to website</a></div></header>
    <section className="tf-main">
      {state==='loading'&&<div className="tf-login tf-login-loading" role="status"><div className="tf-icon"><Loader2 className="tf-spinner" size={24}/></div><h1>Preparing sign in</h1><p>Connecting to Firebase…</p></div>}
      {(state==='login'||state==='verifying')&&<Login message={note} verifying={state==='verifying'}/>}
      {state==='error'&&<div className="tf-login"><div className="tf-icon"><ShieldCheck size={24}/></div><h1>Access unavailable</h1><p role="alert" className="tf-login-error">{note}</p><div className="tf-auth-actions"><button type="button" onClick={()=>{setNote('');setState('verifying');setRetry(n=>n+1);}}><RefreshCw size={16}/> Retry verification</button><button type="button" className="tf-secondary" disabled={signingOut} onClick={()=>void logout()}><LogOut size={16}/> Sign out</button></div></div>}
    </section>
  </div>;
}
