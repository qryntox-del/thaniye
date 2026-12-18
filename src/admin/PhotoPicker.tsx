import { useRef, useState } from 'react';
import { ImagePlus, X } from 'lucide-react';
import { preparePhoto, mediaDataUrl, type PreparedMedia } from './mediaSchema';
import { MediaImage } from '../components/ui/MediaImage';
export function PhotoPicker({existing, revision, value, onChange, onBusy}:{
  existing?:string|null;revision?:number;value:PreparedMedia|null|undefined;onChange:(media:PreparedMedia|null)=>void;onBusy:(busy:boolean)=>void;
}) {
  const input=useRef<HTMLInputElement>(null);
  const [busy,setBusy]=useState(false);
  const [note,setNote]=useState('');
  async function select(file?:File) {
    if(!file)return;
    setBusy(true);onBusy(true);setNote('Optimising photo…');
    try{const prepared=await preparePhoto(file);onChange(prepared);setNote('Photo selected. Save the profile to upload.');}
    catch(error){setNote((error as Error).message);}
    finally{setBusy(false);onBusy(false);if(input.current)input.current.value='';}
  }
  const current=value===undefined?existing:null;
  return <div className="tf-photo-picker">
    <div className="tf-photo-preview">{value?<img src={mediaDataUrl(value)} alt="Selected photo preview"/>:<MediaImage url={current} revision={revision} alt="Consultant photo" person className="tf-picker-image"/>}</div>
    <div className="tf-photo-controls"><label className="tf-file-label">Photo<input ref={input} type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>void select(e.target.files?.[0])} disabled={busy}/></label>
      <button type="button" className="tf-secondary" disabled={busy} onClick={()=>input.current?.click()}><ImagePlus size={16}/>{value||current?'Change photo':'Choose photo'}</button>
      {(value||current)&&<button type="button" className="tf-secondary" disabled={busy} onClick={()=>{onChange(null);setNote('Photo removed on save.');}}><X size={15}/> Remove</button>}
      <small>JPG, PNG or WebP. Compressed automatically.</small><p role="status" className="tf-message">{note}</p>
    </div>
  </div>;
}
