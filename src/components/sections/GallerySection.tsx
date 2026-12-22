import {useEffect,useRef,useState} from 'react';
import {FileText,Download,Image,X} from 'lucide-react';
import {ASSET_COLLECTION,type GalleryRecord} from '../../admin/mediaSchema';
import {MediaImage} from '../ui/MediaImage';
import {decodePhotoCaption} from '../../admin/galleryFraming';

function PublicDocument({record}:{record:GalleryRecord}){
  const [busy,setBusy]=useState(false);const [error,setError]=useState('');
  async function download(){
    setBusy(true);setError('');
    try{
      const {readAsset}=await import('../../admin/mediaFirestore');
      const media=await readAsset(ASSET_COLLECTION,record.id);
      if(media.kind!=='pdf')throw new Error('Document unavailable.');
      const bytes=Uint8Array.from(atob(media.data),char=>char.charCodeAt(0));
      const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));
      const a=document.createElement('a');a.href=url;a.download=(record.title.replace(/[^a-zA-Z0-9_-]+/g,'-').slice(0,70)||'thaniye-resource')+'.pdf';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
    }catch{setError('Document unavailable. Please try again later.');}finally{setBusy(false);}
  }
  return <article className="site-gallery-card site-document"><span className="site-document-icon"><FileText size={26} aria-hidden="true"/></span><div><h3>{record.title}</h3>{record.caption&&<p>{record.caption}</p>}<button type="button" disabled={busy} onClick={()=>void download()} className="site-document-link"><Download size={16}/>{busy?'Downloading…':'Download PDF'}</button>{error&&<p role="status">{error}</p>}</div></article>;
}

function GalleryLightbox({record,onClose}:{record:GalleryRecord;onClose:()=>void}){
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const dialog=ref.current;
    if(dialog&&!dialog.open)dialog.showModal();
  },[]);
  return <dialog ref={ref} className="gallery-lightbox" aria-label="Gallery photo" onClose={onClose}
    onClick={event=>{if(event.target===event.currentTarget)event.currentTarget.close();}}>
    <div className="gallery-lightbox-inner">
      <button type="button" className="gallery-lightbox-close" aria-label="Close photo" onClick={()=>ref.current?.close()}><X size={24} aria-hidden="true"/></button>
      <MediaImage galleryId={record.id} revision={record.revision} alt={record.title||'Thaniye gallery photo'} className="gallery-lightbox-media"/>
    </div>
  </dialog>;
}

export function GallerySection({records,loading,error,onRetry}:{records:GalleryRecord[];loading:boolean;error?:string;onRetry?:()=>void}){
  const photos=records.filter(record=>record.kind==='photo');
  const documents=records.filter(record=>record.kind==='pdf');
  const [selected,setSelected]=useState<string|null>(null);
  const active=photos.find(photo=>photo.id===selected);
  useEffect(()=>{if(selected&&!active)setSelected(null);},[selected,active]);
  return <>
    <section id="gallery" className="client-band site-gallery gallery-photo-section" aria-labelledby="gallery-heading">
      <div className="odyssey-content-width">
        <div className="client-section-intro gallery-intro"><h2 id="gallery-heading">Gallery</h2></div>
        {loading&&photos.length===0&&<p className="site-gallery-empty" role="status">Loading gallery…</p>}
        {!loading&&error&&<div className="site-gallery-empty" role="status"><p>{error}</p>{onRetry&&<button type="button" className="site-document-link" onClick={onRetry}>Try again</button>}</div>}
        {!loading&&!error&&photos.length===0&&<div className="site-gallery-empty"><Image size={26} aria-hidden="true"/><p>No photos yet.</p></div>}
        <div className="gallery-mosaic" aria-label="Gallery photos">
          {Array.from({length:Math.ceil(photos.length/3)},(_,groupIndex)=>{
            const group=photos.slice(groupIndex*3,groupIndex*3+3);
            return <div key={group[0].id} className={'gallery-mosaic-group mosaic-count-'+group.length+(groupIndex%2?' mosaic-reverse':'')}>
              {group.map((record,index)=><button type="button" key={record.id} className="gallery-photo-card" aria-label={'View gallery photo '+(groupIndex*3+index+1)} onClick={()=>setSelected(record.id)}>
                <MediaImage galleryId={record.id} revision={record.revision} alt={record.title||'Thaniye gallery photo'} className="site-gallery-photo" framing={decodePhotoCaption(record.caption).frame}/>
              </button>)}
            </div>;
          })}
        </div>
      </div>
      {active&&<GalleryLightbox key={active.id} record={active} onClose={()=>setSelected(null)}/>}
    </section>
    {documents.length>0&&<section id="resources" className="client-band gallery-resource-section" aria-labelledby="resources-heading">
      <div className="odyssey-content-width"><div className="client-section-intro"><h2 id="resources-heading">Resources</h2></div>
        <div className="gallery-resource-grid">{documents.map(record=><PublicDocument key={record.id} record={record}/>)}</div>
      </div>
    </section>}
  </>;
}
