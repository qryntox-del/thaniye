import { useRef, type FC } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { ArrowUpRight, Check } from 'lucide-react';
import type { ServiceId, ServiceItem } from '../../types/consultation';
import guidance from '../../assets/odyssey/human-guidance.webp';
import finances from '../../assets/odyssey/quiet-obligations.webp';
import lifestyle from '../../assets/odyssey/open-horizon.webp';
import { CinematicServiceVideo } from './CinematicServiceVideo';
import financialVideo from '../../assets/service-cinema/financial-guidance.mp4';
import financialPoster from '../../assets/service-cinema/financial-guidance.webp';
import mentalVideo from '../../assets/service-cinema/mental-health.mp4';
import mentalPoster from '../../assets/service-cinema/mental-health.webp';
import lifestyleVideo from '../../assets/service-cinema/lifestyle-coaching.mp4';
import lifestylePoster from '../../assets/service-cinema/lifestyle-coaching.webp';

interface ServicesSectionProps { services: ServiceItem[]; onFindConsultant: (serviceId: ServiceId) => void; focused?: boolean; selectedTopic?: string | null }
const illustrations: Partial<Record<ServiceId,{image:string;alt:string;video?:string;poster?:string}>> = {
  'mental-wellness': {image:guidance,video:mentalVideo,poster:mentalPoster,alt:'A woman speaking with a mental health professional in an online consultation'},
  'financial-advisory-support': {image:finances,video:financialVideo,poster:financialPoster,alt:'Animated character reviewing bills and opening a personal finance planner'},
  'lifestyle-coaching': {image:lifestyle,video:lifestyleVideo,poster:lifestylePoster,alt:'A woman welcoming morning sunlight, drinking water and walking into a green garden'},
};

function ServiceStory({service,onFindConsultant,focused=false,selectedTopic}:{service:ServiceItem;onFindConsultant:(id:ServiceId)=>void;focused?:boolean;selectedTopic?:string|null}){
  const ref=useRef<HTMLElement>(null);
  const reduceMotion=useReducedMotion();
  const {scrollYProgress}=useScroll({target:ref,offset:['start end','end start']});
  const imageY=useTransform(scrollYProgress,[0,1],[12,-12]);
  const visual=illustrations[service.id];
  return (
    <article ref={ref} id={'service-'+service.id} className="service-story" aria-labelledby={'service-heading-'+service.id}>
      {visual&&<motion.div className={visual.video ? "service-story-art service-story-cinema" : "service-story-art"}
        initial={reduceMotion?false:{opacity:.94,y:16}}
        whileInView={{opacity:1,y:0}} viewport={{once:true,amount:.16}}
        transition={{duration:reduceMotion?0:.65,ease:[.22,1,.36,1]}}>
        {visual.video && visual.poster
          ? <CinematicServiceVideo src={visual.video} poster={visual.poster} alt={visual.alt}/>
          : <motion.img src={visual.image} alt={visual.alt} width={1376} height={768} loading="lazy" decoding="async"
            style={{y:reduceMotion?0:imageY,scale:reduceMotion?1:1.10}}/>}
      </motion.div>}
      <motion.div className="service-story-content"
        initial={reduceMotion?false:{opacity:.96,y:12}}
        whileInView={{opacity:1,y:0}} viewport={{once:true,amount:.18}}
        transition={{duration:reduceMotion?0:.55,ease:[.22,1,.36,1]}}>
        <div className="service-story-main">
          <h3 id={'service-heading-'+service.id}>{service.title}</h3>
          <p className="service-story-summary">{service.summary}</p>
          {focused && selectedTopic && service.focusAreas.includes(selectedTopic) && (
            <p className="service-story-summary"><strong>Your selected support:</strong> {selectedTopic}</p>
          )}
          <button type="button" className="odyssey-button odyssey-button-primary service-story-cta" onClick={()=>onFindConsultant(service.id)}>Get Support <ArrowUpRight size={18} aria-hidden="true"/></button>
        </div>
        <div className="service-story-details">
          <ul className="service-story-topics">{service.focusAreas.slice(0,3).map((topic,i)=><li key={i}><Check size={16} aria-hidden="true"/>{topic}</li>)}</ul>
          {service.focusAreas.length>3&&<details className="service-story-more"><summary>More areas of support</summary><ul className="service-story-topics">{service.focusAreas.slice(3).map((topic,i)=><li key={i}><Check size={16} aria-hidden="true"/>{topic}</li>)}</ul></details>}
          <p className="service-story-scope">{service.scopeNote}</p>
        </div>
      </motion.div>
    </article>
  );
}
export const ServicesSection: FC<ServicesSectionProps> = ({services,onFindConsultant,focused=false,selectedTopic=null}) => (
  <section id="services" className="client-services service-story-section" aria-labelledby="service-stories-heading">
    <div className="odyssey-content-width">
      {focused ? (
        <h1 id="service-stories-heading" className="sr-only">{services[0]?.title ?? 'Selected service'}</h1>
      ) : (
        <div className="client-section-intro"><h2 id="service-stories-heading">Support for the way you live.</h2><p>Choose what you need. Every consultation takes place online.</p></div>
      )}
      <div className="service-story-list">
        {focused && !services.length && <p role="status">The selected service details are not available yet. Please try again shortly.</p>}
        {services.map(service=><ServiceStory key={service.id} service={service} onFindConsultant={onFindConsultant} focused={focused} selectedTopic={selectedTopic}/>)}
      </div>
    </div>
  </section>
);
