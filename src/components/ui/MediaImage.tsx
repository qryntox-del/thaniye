import { useEffect, useRef, useState } from 'react';
import { UserRound, Image as ImageIcon } from 'lucide-react';
import { markerId, mediaDataUrl, PHOTO_COLLECTION, ASSET_COLLECTION } from '../../admin/mediaSchema';
import {galleryImageStyle,type GalleryFraming} from '../../admin/galleryFraming';

import { withDeadline } from '../../integrations/publicRequest';
const pendingAssets = new Map<string, Promise<string>>();
function loadImage(key: string, gallery: boolean, id: string) {
  const existing = pendingAssets.get(key);
  if (existing) return existing;
  const work = withDeadline(import('../../admin/mediaFirestore').then(m => m.readAsset(gallery ? ASSET_COLLECTION : PHOTO_COLLECTION, id))).then(mediaDataUrl).finally(() => pendingAssets.delete(key));
  pendingAssets.set(key, work);
  return work;
}
export function MediaImage({ url, galleryId, revision, alt, className='', person=false, framing }: {
  url?: string|null; galleryId?: string; revision?: number; alt: string; className?: string; person?: boolean; framing?: GalleryFraming;
}) {
  const id = galleryId || markerId(url);
  const holder=useRef<HTMLDivElement>(null);
  const [seen,setSeen]=useState(false);
  const [asset,setAsset]=useState<{key:string;src:string}|null>(null);
  const [failed,setFailed]=useState(false);
  const key=(galleryId?'g:':'p:')+id+':'+(revision??0);
  const direct=typeof url==='string'&&url.startsWith('https://')&&!markerId(url)?url:null;
  useEffect(()=>{
    const el=holder.current;
    if(!el||!id)return;
    if(!('IntersectionObserver' in window)){setSeen(true);return;}
    const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){setSeen(true);observer.disconnect();}},{rootMargin:'180px'});
    observer.observe(el);
    return()=>observer.disconnect();
  },[id]);
  useEffect(()=>{
    setFailed(false);
    if(!id||!seen)return;
    let active=true;
    void loadImage(key,Boolean(galleryId),id).then(src=>{
      if(active)setAsset({key,src});
    }).catch(()=>{if(active)setFailed(true);});
    return()=>{active=false;};
  },[key,id,seen,galleryId]);
  const src=direct || (asset?.key===key?asset.src:null);
  return <div ref={holder} className={'media-image-holder '+className+(framing?' gallery-framed-image':'')}>
    {src&&!failed?<img src={src} alt={alt} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={()=>setFailed(true)} className="h-full w-full object-cover" style={framing?galleryImageStyle(framing):undefined}/>:person?<UserRound size={32} aria-hidden="true"/>:<ImageIcon size={32} aria-hidden="true"/>}
  </div>;
}
