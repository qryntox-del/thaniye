import {withDeadline} from './publicRequest';
import {useEffect,useState} from 'react';
import {DEFAULT_SITE,type GalleryRecord,type SiteContent} from '../admin/mediaSchema';
export function usePublicSite(includeGallery = true){
  const [content,setContent]=useState<SiteContent>(DEFAULT_SITE);
  const [gallery,setGallery]=useState<GalleryRecord[]>([]);
  const [loading,setLoading]=useState(includeGallery);
  const [galleryError,setGalleryError]=useState('');
  const [retry,setRetry]=useState(0);
  useEffect(()=>{
    if(new URLSearchParams(location.search).get('thaniye-admin')==='1')return;
    if(!import.meta.env.VITE_FIREBASE_API_KEY||!import.meta.env.VITE_FIREBASE_PROJECT_ID){
      setGalleryError(includeGallery?'Gallery is currently unavailable.':'');setLoading(false);return;
    }
    let active=true;let generation=0;let lastStart=0;
    const failure="Gallery couldn't load. Check your connection and try again.";
    const refresh=async(force=false)=>{
      // The initial request must run even when a mobile browser starts hidden.
      if(!force&&(document.hidden||Date.now()-lastStart<15000))return;
      lastStart=Date.now();
      const g=++generation;
      const current=()=>active&&g===generation;
      setGalleryError('');
      setLoading(includeGallery);
      const module=import('../admin/mediaFirestore');
      // Bound the import and the server reads, independently.
      void withDeadline(module.then(m=>m.getSiteContent()),15000)
        .then(site=>{if(current())setContent(site.content);})
        .catch(()=>{if(current())setContent(DEFAULT_SITE);});
      if(!includeGallery){setGallery([]);return;}
      try{
        const media=await withDeadline(module.then(m=>m.listGallery()),15000);
        if(current())setGallery(media);
      }catch{
        if(current()){setGallery([]);setGalleryError(failure);}
      }finally{
        if(current())setLoading(false);
      }
    };
    const refreshVisible=()=>{void refresh();};
    const online=()=>{lastStart=0;void refresh();};
    const offline=()=>{generation++;lastStart=0;setGallery([]);setContent(DEFAULT_SITE);setGalleryError(includeGallery?failure:'');setLoading(false);};
    void refresh(true);
    document.addEventListener('visibilitychange',refreshVisible);
    window.addEventListener('focus',refreshVisible);
    window.addEventListener('pageshow',refreshVisible);
    window.addEventListener('online',online);
    window.addEventListener('offline',offline);
    const timer=window.setInterval(refreshVisible,120000);
    return()=>{active=false;generation++;window.clearInterval(timer);document.removeEventListener('visibilitychange',refreshVisible);window.removeEventListener('focus',refreshVisible);window.removeEventListener('pageshow',refreshVisible);window.removeEventListener('online',online);window.removeEventListener('offline',offline);};
  },[includeGallery,retry]);
  return {content,gallery,loading,galleryError,retryGallery:()=>setRetry(value=>value+1)};
}
