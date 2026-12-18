import {useEffect,useState} from 'react';
import {DEFAULT_SITE,type GalleryRecord,type SiteContent} from '../admin/mediaSchema';
export function usePublicSite(){
  const [content,setContent]=useState<SiteContent>(DEFAULT_SITE);
  const [gallery,setGallery]=useState<GalleryRecord[]>([]);
  const [loading,setLoading]=useState(true);
  useEffect(()=>{
    if(new URLSearchParams(location.search).get('thaniye-admin')==='1')return;
    if(!import.meta.env.VITE_FIREBASE_API_KEY||!import.meta.env.VITE_FIREBASE_PROJECT_ID){setLoading(false);return;}
    let active=true;let generation=0;
    const refresh=async()=>{
      const g=++generation;
      try{
        const {getSiteContent,listGallery}=await import('../admin/mediaFirestore');
        if(!active||g!==generation)return;
        const [site,media]=await Promise.allSettled([getSiteContent(),listGallery()]);
        if(!active||g!==generation)return;
        setContent(site.status==='fulfilled'?site.value.content:DEFAULT_SITE);
        setGallery(media.status==='fulfilled'?media.value:[]);
      }catch{if(active&&g===generation){setContent(DEFAULT_SITE);setGallery([]);}}
      finally{if(active&&g===generation)setLoading(false);}
    };
    const offline=()=>{generation++;setGallery([]);setContent(DEFAULT_SITE);setLoading(false);};
    void refresh();window.addEventListener('focus',refresh);window.addEventListener('online',refresh);window.addEventListener('offline',offline);
    const timer=window.setInterval(refresh,120000);
    return()=>{active=false;generation++;window.clearInterval(timer);window.removeEventListener('focus',refresh);window.removeEventListener('online',refresh);window.removeEventListener('offline',offline);};
  },[]);
  return {content,gallery,loading};
}
