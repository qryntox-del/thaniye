import { useEffect, useState, type FormEvent } from 'react';
import {InlineDeleteAction} from './InlineDeleteAction';
import {useInlineConfirmation,InlineConfirmAction} from './InlineConfirmation';
import {GalleryPhotoAdjuster} from './GalleryPhotoAdjuster';
import {decodePhotoCaption,encodePhotoCaption,FULL_PHOTO,type GalleryFraming} from './galleryFraming';
import { ImagePlus, FileText, Pencil, Archive, ArrowLeft } from 'lucide-react';
import { listGallery, saveGallery, deleteGallery, getSiteContent, saveSiteContent } from './mediaFirestore';
import { preparePhoto, preparePdf, mediaDataUrl, DEFAULT_SITE, validateGallery, validateSite, type GalleryRecord, type GalleryFields, type PreparedMedia, type SiteContent } from './mediaSchema';
import { MediaImage } from '../components/ui/MediaImage';

function GalleryEditor({record,onBack,onSaved}:{record:GalleryRecord|null;onBack:()=>void;onSaved:()=>Promise<void>}) {
  const [fields,setFields]=useState<GalleryFields>(record?{title:record.title,caption:record.kind==='photo'?decodePhotoCaption(record.caption).caption:record.caption,kind:record.kind,status:record.status,consent:record.consent}:{title:'',caption:'',kind:'photo',status:'draft',consent:false});
  const [media,setMedia]=useState<PreparedMedia|null>(null);
  const [frame,setFrame]=useState<GalleryFraming>(()=>record?.kind==='photo'?decodePhotoCaption(record.caption).frame:{...FULL_PHOTO});
  const confirmation=useInlineConfirmation();
  const [busy,setBusy]=useState(false);const [note,setNote]=useState('');
  async function choose(file?:File) {
    if(!file)return;
    setBusy(true);setNote('Preparing file…');
    try {const result=await (fields.kind==='photo'?preparePhoto(file):preparePdf(file));setMedia(result);if(result.kind==='photo')setFrame({...FULL_PHOTO});setFields(f=>({...f,consent:false}));setNote('File ready to save.');}
    catch(e){setNote((e as Error).message);}
    finally{setBusy(false);}
  }
  async function save(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();if(busy||confirmation.pending)return;
    const action=(e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement|null;
    const status=action?.value==='published'?'published':'draft';
    let caption=fields.caption;
    try{if(fields.kind==='photo')caption=encodePhotoCaption(caption,frame);}catch(error){setNote((error as Error).message);return;}
    const candidate={...fields,caption,title:fields.kind==='photo'?(fields.title.trim()||'Gallery photo'):fields.title,status} as GalleryFields;
    if(!record&&!media){setNote('Choose a file first.');return;}
    const err=validateGallery(candidate);if(err){setNote(err);return;}
    if(status==='published'&&!await confirmation.ask('Publish this approved photo or document on the public website?','Publish'))return;
    if(record?.status==='published'&&status==='draft'&&!await confirmation.ask('Remove this item from the public gallery and save as a private draft?','Unpublish'))return;
    setBusy(true);setNote('Saving…');
    try{await saveGallery(candidate,media,record??undefined);await onSaved();}
    catch(e){setNote((e as Error).message);}
    finally{setBusy(false);}
  }
  return <section className="tf-panel tf-editor"><div className="tf-top"><h2>{record?'Edit gallery item':'Add to gallery'}</h2><button type="button" className="tf-secondary" disabled={busy||confirmation.pending} onClick={onBack}><ArrowLeft size={16}/> Back</button></div>
    <form onSubmit={save}><fieldset disabled={busy||confirmation.pending} className="tf-fieldset">
      <label>Type<select value={fields.kind} disabled={!!record||busy} onChange={e=>{setFields(f=>({...f,kind:e.target.value as GalleryFields['kind'],consent:false}));setMedia(null);setFrame({...FULL_PHOTO});setNote('');}}><option value="photo">Activity photo</option><option value="pdf">Public PDF resource</option></select></label>
      {fields.kind==='pdf'&&<label>Document title<input required minLength={2} maxLength={100} value={fields.title} onChange={e=>setFields(f=>({...f,title:e.target.value}))}/></label>}
      {fields.kind==='pdf'&&<label>Description<textarea rows={3} maxLength={500} value={fields.caption} onChange={e=>setFields(f=>({...f,caption:e.target.value}))}/></label>}
      <label className="tf-file-box">{record?'Replace file (optional)':'Choose file'}<input type="file" key={fields.kind} accept={fields.kind==='photo'?'image/jpeg,image/png,image/webp':'application/pdf,.pdf'} onChange={e=>void choose(e.target.files?.[0])}/><small>{fields.kind==='photo'?'Photos are compressed to 200 KB.':'PDF must be 400 KB or smaller.'}</small></label>
      {fields.kind==='photo'&&(media?.kind==='photo'||record?.kind==='photo')&&
        <GalleryPhotoAdjuster src={media?.kind==='photo'?mediaDataUrl(media):undefined} galleryId={record?.id} revision={record?.revision} frame={frame} onChange={setFrame}/>}
      {media?.kind==='pdf'&&<p>PDF selected ({Math.ceil(media.bytes/1024)} KB)</p>}
      {fields.kind==='photo'&&frame.mode==='fill'&&fields.caption.length>460&&<label>Previous photo description (not displayed)<textarea maxLength={500} rows={2} value={fields.caption} onChange={e=>setFields(f=>({...f,caption:e.target.value}))}/><small>Shorten this legacy description if necessary to save the crop settings.</small></label>}
      <label className="tf-check"><input type="checkbox" checked={fields.consent} onChange={e=>setFields(f=>({...f,consent:e.target.checked}))}/>Approved for public publication. No patient records, private documents or identifying client details.</label>
      <div className="tf-actions"><button className="tf-secondary" type="submit" value="draft">{record?.status==='published'?'Unpublish & save draft':'Save draft'}</button><button type="submit" value="published">Publish</button></div>
    </fieldset>{confirmation.panel}<p role="status" className="tf-message">{note}</p></form>
  </section>;
}
export function MediaManager(){
  const [records,setRecords]=useState<GalleryRecord[]>([]);
  const [editor,setEditor]=useState<GalleryRecord|'new'|null>(null);
  const [note,setNote]=useState('Loading gallery…'); const [busy,setBusy]=useState(false); const [ready,setReady]=useState(false);
  async function refresh(){setBusy(true);try{setRecords(await listGallery(true));setReady(true);setNote('');}catch(e){setReady(false);setNote((e as Error).message+' Check Phase 4C Firestore rules.');}finally{setBusy(false);}}
  useEffect(()=>{void refresh();},[]);
  if(editor)return <GalleryEditor key={editor==='new'?'new':editor.id+':'+editor.revision} record={editor==='new'?null:editor} onBack={()=>setEditor(null)} onSaved={async()=>{setEditor(null);await refresh();}}/>;
  return <section className="tf-panel"><div className="tf-top"><div><h2>Photos & documents</h2></div><button type="button" disabled={!ready||busy} onClick={()=>setEditor('new')}><ImagePlus size={17}/> Add photo / PDF</button></div>
    {note&&<p role="status">{note}</p>}{!ready&&!busy&&<button type="button" onClick={()=>void refresh()}>Retry</button>}
    {ready&&records.length===0&&<div className="tf-empty"><ImagePlus size={30}/><h3>No gallery items yet</h3></div>}
    <ul className="tf-list">{records.map(r=><li key={r.id}><div className="tf-gallery-mini">{r.kind==='photo'?<MediaImage galleryId={r.id} revision={r.revision} alt={r.title}/>:<FileText size={25}/>}</div><div className="tf-list-main"><span className={'tf-status tf-'+r.status}>{r.status}</span><h3>{r.kind==='photo'?'Photo':r.title}</h3>{r.kind==='pdf'&&<p>PDF</p>}</div><div className="tf-actions"><button className="tf-secondary" type="button" disabled={busy} onClick={()=>setEditor(r)}><Pencil size={14}/>Edit</button>{r.status!=='archived'&&<InlineConfirmAction key={'archive-'+r.id+':'+r.revision} disabled={busy} label="Archive" message="Archive this item? It will be hidden from the public website." onConfirm={async()=>{if(busy)return;setBusy(true);try{await saveGallery({...r,status:'archived'},null,r);await refresh();}catch(e){setNote((e as Error).message);}finally{setBusy(false);}}}><Archive size={14}/>Archive</InlineConfirmAction>}<InlineDeleteAction key={r.id+':'+r.revision} disabled={busy||!ready} label={r.kind==='photo'?'Delete gallery photo':'Delete PDF '+r.title} message="Delete this item and its file permanently?" onDelete={async()=>{if(busy)return;setBusy(true);try{await deleteGallery(r);await refresh();setNote('Gallery item deleted.');}catch(e){setNote((e as Error).message);}finally{setBusy(false);}}}/></div></li>)}</ul>
  </section>;
}
export function SiteEditor(){
  const confirmation=useInlineConfirmation();
  const [fields,setFields]=useState<SiteContent>(DEFAULT_SITE);const [revision,setRevision]=useState(0);const [ready,setReady]=useState(false);const [busy,setBusy]=useState(true);const [note,setNote]=useState('Loading…');
  async function load(){setBusy(true);try{const result=await getSiteContent();setFields(result.content);setRevision(result.revision);setReady(true);setNote('');}catch(e){setNote((e as Error).message+' Check updated rules.');setReady(false);}finally{setBusy(false);}}
  useEffect(()=>{void load();},[]);
  async function submit(e:FormEvent){e.preventDefault();if(busy||confirmation.pending)return;if(!validateSite(fields)){setNote('Fill in each field within its limit.');return;}if(!await confirmation.ask('Update the public website text?','Save website content'))return;setBusy(true);try{await saveSiteContent(fields,revision);await load();setNote('Website content saved. Refresh the public site.');}catch(e){setNote((e as Error).message);}finally{setBusy(false);}}
  return <section className="tf-panel tf-editor"><h2>Website content</h2><p>Manage the home introduction and About section. Brand tagline and emergency/privacy notices remain unchanged.</p>
    {ready?<form onSubmit={submit}><fieldset className="tf-fieldset" disabled={busy||confirmation.pending}>{([['heroText','Home introduction',220],['aboutText','About Thaniye',700],['vision','Vision',350],['mission','Mission',500]] as const).map(([key,label,max])=><label key={key}>{label}<textarea rows={3} required minLength={5} maxLength={max} value={fields[key]} onChange={e=>setFields(f=>({...f,[key]:e.target.value}))}/></label>)}<div className="tf-actions"><button className="tf-secondary" type="button" onClick={()=>setFields(DEFAULT_SITE)}>Load original text</button><button type="submit">Save website content</button></div></fieldset>{confirmation.panel}</form>:!busy&&<button type="button" onClick={()=>void load()}>Retry</button>}<p role="status" className="tf-message">{note}</p></section>;
}
