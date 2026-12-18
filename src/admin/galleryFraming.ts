import type { CSSProperties } from 'react';

/** Per-photo presentation, not a destructive crop of the uploaded JPEG. */
export interface GalleryFraming {
  mode: 'fit' | 'fill';
  zoom: number;
  x: number;
  y: number;
}

export const FULL_PHOTO: GalleryFraming = { mode:'fit', zoom:100, x:50, y:50 };
const marker = /(?:^|\n)\[thaniye-frame:v1:(fill|fit):(\d{1,3}):(\d{1,3}):(\d{1,3})\]$/;
const bound = (n:number,min:number,max:number,fallback:number) => Number.isFinite(n) ? Math.round(Math.min(max,Math.max(min,n))) : fallback;

export function normalizeFraming(frame: GalleryFraming): GalleryFraming {
  if(frame.mode!=='fill')return {...FULL_PHOTO};
  return {mode:'fill',zoom:bound(frame.zoom,100,250,100),x:bound(frame.x,0,100,50),y:bound(frame.y,0,100,50)};
}

/**
 * The existing photo-only caption slot carries a reserved presentation suffix.
 * This keeps legacy Firestore document keys/rules intact and preserves any
 * existing caption verbatim (PDF descriptions are never passed here).
 */
export function decodePhotoCaption(caption:string):{caption:string;frame:GalleryFraming} {
  const match=marker.exec(caption);
  if(!match)return {caption,frame:{...FULL_PHOTO}};
  const [,mode,zoom,x,y]=match;
  return {caption:caption.slice(0,match.index),frame:normalizeFraming({mode:mode as GalleryFraming['mode'],zoom:Number(zoom),x:Number(x),y:Number(y)})};
}

export function encodePhotoCaption(caption:string,frame:GalleryFraming):string {
  const plain=decodePhotoCaption(caption).caption;
  const f=normalizeFraming(frame);
  if(f.mode==='fit')return plain;
  const tail='[thaniye-frame:v1:'+f.mode+':'+f.zoom+':'+f.x+':'+f.y+']';
  const value=plain ? plain+'\n'+tail : tail;
  if(value.length>500)throw new Error('This photo has a long legacy description. Full-photo fit can still be saved; shorten its description before saving a crop.');
  return value;
}

/** Shared by editor previews and public cards. The frame always clips, never the original asset. */
export function galleryImageStyle(frame:GalleryFraming):CSSProperties {
  const f=normalizeFraming(frame);
  if(f.mode==='fit')return {position:'absolute',inset:0,width:'100%',height:'100%',maxWidth:'none',objectFit:'contain',objectPosition:'center',transform:'none'};
  const overflow=f.zoom-100;
  return {position:'absolute',width:f.zoom+'%',height:f.zoom+'%',maxWidth:'none',maxHeight:'none',
    left:-(overflow*f.x/100)+'%',top:-(overflow*f.y/100)+'%',objectFit:'cover',objectPosition:f.x+'% '+f.y+'%',transform:'none'};
}
