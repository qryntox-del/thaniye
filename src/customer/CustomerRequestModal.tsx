import { useEffect,useRef,useState,type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, MessageCircle, CheckCircle2 } from 'lucide-react';
import { CustomerDialog } from './CustomerDialog';
import { whatsappDraft, rememberWhatsAppHandoff, primeThankYouSound, fullName } from './whatsappHandoff';
import { genderLabels,type CustomerProfile } from './customerStore';
import { createReferencedSupportRequest, watchSupportRequestCooldown } from './referencedSupportRequest';
import { cooldownSeconds, SupportRequestCooldownError } from './requestCooldown';
import {publicCustomerError} from './customerPresentation';
import { withDeadline } from '../integrations/publicRequest';
import { setOfficialContact } from '../config/whatsappConfig';
import { buildServiceWhatsAppLink } from '../integrations/whatsapp';
import { trackEngagementEvent } from '../integrations/analytics';
import { filterActiveConsultants } from '../integrations/adminAdapter';
import type { ConsultantProfile,ServiceId,ServiceItem } from '../types/consultation';

type Props={
  profile:CustomerProfile;services:ServiceItem[];consultants:ConsultantProfile[];
  initialServiceId:ServiceId|null;initialConsultantId:string|null;
  onClose:()=>void;onBack?:()=>void;initialTopic?:string|null;
};
export function CustomerRequestModal({profile,services,consultants,initialServiceId,initialConsultantId,onClose,onBack,initialTopic}:Props) {
  const [serviceId,setServiceId]=useState<ServiceId|''>(initialServiceId??'');
  const [consultantId,setConsultantId]=useState(initialConsultantId??'');
  const service=services.find(item=>item.id===serviceId)??null;
  const matchingConsultants=service?filterActiveConsultants(consultants,service.id):[];
  const consultant=matchingConsultants.find(item=>item.id===consultantId)??null;
  const [requirement,setRequirement]=useState(initialTopic&&service?.focusAreas.includes(initialTopic)?initialTopic:'');
  const [consent,setConsent]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [saved,setSaved]=useState<{id:string;url:string}|null>(null);
  const submitting=useRef(false);
  const [guard,setGuard]=useState({uid:profile.uid,until:0});
  const [now,setNow]=useState(Date.now);
  const until=guard.uid===profile.uid?guard.until:0;
  const seconds=cooldownSeconds(until,now);
  useEffect(()=>{
    setGuard({uid:profile.uid,until:0});
    setNow(Date.now());
    return watchSupportRequestCooldown(profile.uid, next=>{
      setGuard({uid:profile.uid,until:next});
      setNow(Date.now());
    });
  },[profile.uid]);
  useEffect(()=>{
    if(until<=Date.now())return;
    const tick=()=>setNow(Date.now());
    const timer=window.setInterval(tick,250);
    window.addEventListener('focus',tick);
    return ()=>{clearInterval(timer);window.removeEventListener('focus',tick);};
  },[until]);
  const whatsapp=service?buildServiceWhatsAppLink(service):null;
  function changeService(next:ServiceId|''){
    setServiceId(next);setConsultantId('');setConsent(false);setError('');
    if(requirement===initialTopic)setRequirement('');
  }
  async function submit(e:FormEvent) {
    e.preventDefault();
    if(submitting.current||saved||cooldownSeconds(until)>0)return;
    setError('');
    if(!service){setError('Please choose a service.');return;}
    if(consultantId&&!consultant){setError('This consultant is not currently available. Go back to choose another consultant or Thaniye care team.');return;}
    if(!consent){setError('Please agree to share your request with the Thaniye care team.');return;}
    if(!whatsapp?.isReady||!whatsapp.deepLinkUrl){setError('WhatsApp support is temporarily unavailable. Please try again shortly.');return;}
    // Prepare a quiet confirmation chime while this real user gesture is available.
    primeThankYouSound();
    submitting.current=true;setBusy(true);
    try {
      // Confirm the configured destination from the server before saving.
      const { getContactSettings } = await import('../admin/dashboardFirestore');
      const contact = await withDeadline(getContactSettings()).catch(() => {
        throw new Error('Could not verify the official contact. Please try again.');
      });
      setOfficialContact(contact.number);
      const fresh = buildServiceWhatsAppLink(service);
      if (!fresh.isReady || !fresh.deepLinkUrl) throw new Error('Official WhatsApp is unavailable.');
      // The consented request is stored first. Only the explicitly consented
      // full name, gender, selected service and reference enter the WhatsApp draft.
      const id=await createReferencedSupportRequest(profile,service.id,consultant?.id??null,requirement);
      const url=new URL(fresh.deepLinkUrl);
      url.searchParams.set('text',whatsappDraft(id,profile.name,genderLabels[profile.gender],service.title));
      setSaved({id,url:url.toString()});
      trackEngagementEvent({eventType:'whatsapp_link_click',serviceId:service.id,consultantId:consultant?.id,destinationType:'official_business_service'});
      rememberWhatsAppHandoff(profile.uid,id);
      window.location.assign(url.toString());
    }catch(e){
      if(e instanceof SupportRequestCooldownError){
        setGuard({uid:profile.uid,until:e.until});
        setNow(Date.now());
        setError('');
      }else setError(publicCustomerError(e));
    }finally{setBusy(false);submitting.current=false;}
  }
  return <CustomerDialog title={saved?'Your request is ready':'Get support'} description={saved?'Your request has been saved with Thaniye. Open WhatsApp and send the prepared message.':'Review your details and continue to WhatsApp.'} onClose={onClose} busy={busy}>
    {saved?<div className="tc-form"><div className="tc-profile"><CheckCircle2 size={24}/><strong>Request saved</strong><small>Reference</small><code>{saved.id}</code><p>Awaiting WhatsApp confirmation</p></div><a className="tc-primary" href={saved.url} target="_blank" rel="noopener noreferrer" onClick={()=>{primeThankYouSound();rememberWhatsAppHandoff(profile.uid,saved.id);}}><MessageCircle size={18}/> Open WhatsApp</a><p className="tc-note">Your message is not sent until you tap Send in WhatsApp.</p></div>:<form className="tc-form" onSubmit={submit} noValidate>
      {onBack&&<button type="button" className="tc-text-button" onClick={onBack} disabled={busy} style={{display:'inline-flex',alignItems:'center',gap:7,minHeight:36}}><ArrowLeft size={16} aria-hidden="true"/> Back</button>}
      <div className="tc-profile"><small>Your details · auto-filled</small><strong>{profile.name}</strong><span>{profile.phone} · {genderLabels[profile.gender]}</span></div>
      <label>Service<select value={serviceId} required disabled={busy||!!onBack} onChange={e=>changeService(e.target.value as ServiceId|'')}><option value="" disabled>Select a service</option>{services.map(item=><option key={item.id} value={item.id}>{item.title}</option>)}</select></label>
      {service&&<label>Consultant<select value={consultantId} disabled={busy||!!onBack} onChange={e=>{setConsultantId(e.target.value);setError('');}}><option value="">Thaniye care team</option>{consultantId&&!consultant&&<option value={consultantId} disabled>Previously selected consultant (unavailable)</option>}{matchingConsultants.map(item=><option key={item.id} value={item.id}>{item.fullName}</option>)}</select></label>}
      <label>Support enquiry <small>(optional)</small><textarea value={requirement} onChange={e=>setRequirement(e.target.value)} maxLength={280} rows={3} disabled={busy} placeholder="A brief description of the support you are looking for."/></label>
      <p className="tc-note">Please do not include medical records, diagnoses, financial account numbers or other sensitive details.</p>
      <label className="tc-consent"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)} required disabled={busy}/><span>I agree to save my details and request with the authorised Thaniye care team. I also agree to include my full name ({fullName(profile.name)}), gender ({genderLabels[profile.gender]}), selected service ({service?.title??'choose a service'}) and request reference in the WhatsApp draft. My entered mobile number and enquiry will not be added to the draft.</span></label>
      {service&&!whatsapp?.isReady&&<p className="tc-error" role="alert">WhatsApp support is temporarily unavailable. Please try again shortly.</p>}
      {error&&<p className="tc-error" role="alert">{error}</p>}
      {seconds>0&&<p className="tc-note" role="status">Your recent request has been saved. You can create another support request shortly.</p>}
      <button className="tc-primary" type="submit" disabled={busy||seconds>0} style={seconds>0&&!busy?{cursor:'default'}:undefined}>{busy?'Saving request…':seconds>0?`Available in ${seconds}s`:'Continue to WhatsApp'}{seconds===0&&<ArrowRight size={17}/>}</button>
      <p className="tc-note">WhatsApp opens a prepared draft. Tap Send there. A saved request is not a confirmed appointment or payment.</p>
    </form>}
  </CustomerDialog>;
}
