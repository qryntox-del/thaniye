import {useEffect,useState,type FormEvent} from 'react';
import {MessageCircle,ExternalLink,Save,RefreshCw} from 'lucide-react';
import {getContactSettings,saveContactSettings} from './dashboardFirestore';
import {contactDisplay,normalizeContact} from './dashboardModel';
import {useInlineConfirmation} from './InlineConfirmation';

export function ContactSettings(){
  const confirmation=useInlineConfirmation();
  const [number,setNumber]=useState('');
  const [revision,setRevision]=useState(0);
  const [ready,setReady]=useState(false);
  const [busy,setBusy]=useState(true);
  const [note,setNote]=useState('Loading contact settings…');
  async function load(){
    setBusy(true);
    try {const result=await getContactSettings();setNumber(contactDisplay(result.number));setRevision(result.revision);setReady(true);setNote('');}
    catch(e){setReady(false);setNote('Contact settings unavailable. Check the Phase 4A Firestore rules and connection. '+(e as Error).message);}
    finally{setBusy(false);}
  }
  useEffect(()=>{void load();},[]);
  const valid=normalizeContact(number);
  async function submit(e:FormEvent){
    e.preventDefault();
    if(busy||!ready||!valid||confirmation.pending)return;
    if(!await confirmation.ask('Change all public WhatsApp and call links to '+contactDisplay(valid)+'?','Save contact'))return;
    setBusy(true);
    try{await saveContactSettings(valid,revision);await load();setNote('Saved. Public links update on refresh, focus or within two minutes.');}
    catch(e){setNote((e as Error).message);}
    finally{setBusy(false);}
  }
  return <section className="tf-panel tf-editor tf-contact-panel">
    <div className="tf-top"><div><h2>Official WhatsApp & phone</h2><p>One contact number for every public enquiry and consultant request.</p></div><span className="td-square"><MessageCircle size={21}/></span></div>
    {ready?<form onSubmit={submit}><fieldset disabled={busy||confirmation.pending} className="tf-fieldset">
      <label>International phone number<input type="tel" autoComplete="tel" placeholder="+91 79072 04187" required value={number} onChange={e=>setNumber(e.target.value)} maxLength={30}/><small>Include the country code, e.g. +91. Confirm that the company controls this number.</small></label>
      <div className="td-phone-preview"><MessageCircle size={18}/><div><strong>{valid?contactDisplay(valid):'Enter a valid number'}</strong><small>Public contact preview</small></div></div>
      <div className="tf-actions"><button type="submit" disabled={!valid||busy}><Save size={16}/> Save changes</button>{valid&&<a className="td-test-link" href={'https://wa.me/'+valid} target="_blank" rel="noopener noreferrer">Test WhatsApp <ExternalLink size={15}/></a>}</div>
    </fieldset>{confirmation.panel}</form>:!busy&&<button type="button" className="tf-secondary" onClick={()=>void load()}><RefreshCw size={16}/> Retry</button>}
    <p className="tf-message" role="status">{note}</p>
  </section>;
}
