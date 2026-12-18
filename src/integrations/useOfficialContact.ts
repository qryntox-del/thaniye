import {useEffect,useState} from 'react';
import {setOfficialContact,WHATSAPP_CONFIG} from '../config/whatsappConfig';
export function useOfficialContact(){
  const [number,setNumber]=useState(WHATSAPP_CONFIG.officialNumberNormalized);
  useEffect(()=>{
    if(new URLSearchParams(location.search).get('thaniye-admin')==='1'||!import.meta.env.VITE_FIREBASE_API_KEY||!import.meta.env.VITE_FIREBASE_PROJECT_ID)return;
    let active=true,generation=0;
    async function refresh(){
      const g=++generation;
      try{
        const {getContactSettings}=await import('../admin/dashboardFirestore');
        const result=await getContactSettings();
        if(active&&g===generation){setOfficialContact(result.number);setNumber(result.number);}
      }catch{/* Keep the last confirmed number, or the bundled official default. */}
    }
    void refresh();window.addEventListener('focus',refresh);window.addEventListener('online',refresh);
    const timer=window.setInterval(refresh,120000);
    return ()=>{active=false;generation++;window.clearInterval(timer);window.removeEventListener('focus',refresh);window.removeEventListener('online',refresh);};
  },[]);
  return number;
}
