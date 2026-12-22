import {withDeadline} from './publicRequest';
import {useEffect,useState} from 'react';
import {DEFAULT_SITE,type GalleryRecord,type SiteContent} from '../admin/mediaSchema';
export function usePublicSite(includeGallery = true){
  const [content,setContent]=useState<SiteContent>(DEFAULT_SITE);
  const [gallery,setGallery]=useState<GalleryRecord[]>([]);
  const [loading,setLoading]=useState(true);
  useEffect(()=>{
    if(new URLSearchParams(location.search).get('thaniye-admin')==='1')return;
    if(!import.meta.env.VITE_FIREBASE_API_KEY||!import.meta.env.VITE_FIREBASE_PROJECT_ID){setLoading(false);return;}
    let active=true;let generation=0;let lastStart=0;
    const refresh=async()=>{
      if(document.hidden||Date.now()-lastStart<10000)return;lastStart=Date.now();
      const g=++generation;
      try{
        const {getSiteContent,listGallery}=await import('../admin/mediaFirestore');
        if(!active||g!==generation)return;
        const [site,media]=await Promise.allSettled([withDeadline(getSiteContent()),includeGallery?withDeadline(listGallery()):Promise.resolve([] as GalleryRecord[])]);
        if(!active||g!==generation)return;
        setContent(site.status==='fulfilled'?site.value.content:DEFAULT_SITE);
        setGallery(media.status==='fulfilled'?media.value:[]);
      }catch{if(active&&g===generation){setContent(DEFAULT_SITE);setGallery([]);}}
      finally{if(active&&g===generation)setLoading(false);}
    };
    const offline=()=>{generation++;lastStart=0;setGallery([]);setContent(DEFAULT_SITE);setLoading(false);};
    void refresh();document.addEventListener('visibilitychange',refresh);window.addEventListener('focus',refresh);window.addEventListener('online',refresh);window.addEventListener('offline',offline);
    const timer=window.setInterval(refresh,120000);
    return()=>{active=false;generation++;window.clearInterval(timer);document.removeEventListener('visibilitychange',refresh);window.removeEventListener('focus',refresh);window.removeEventListener('online',refresh);window.removeEventListener('offline',offline);};
  },[includeGallery]);
  return {content,gallery,loading};
}
