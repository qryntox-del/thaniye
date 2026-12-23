import { useEffect, useId, useRef, useState } from 'react';
import { ArrowRight, Brain, ChevronDown, Heart, TrendingUp } from 'lucide-react';
import type { ServiceId, ServiceItem } from '../../types/consultation';
import { buildGeneralWhatsAppLink } from '../../integrations/whatsapp';
import mentalVideo from '../../assets/service-cinema/mental-health.mp4';
import mentalPoster from '../../assets/service-cinema/mental-health.webp';
import financialVideo from '../../assets/service-cinema/financial-guidance.mp4';
import financialPoster from '../../assets/service-cinema/financial-guidance.webp';
import lifestyleVideo from '../../assets/service-cinema/lifestyle-coaching.mp4';
import lifestylePoster from '../../assets/service-cinema/lifestyle-coaching.webp';
import './hero-service-selector.css';

// Optional compact card-only encodes. Full service videos remain unchanged.
// Vite resolves the matching files at build time, falling back to originals.
const compactPreviews = import.meta.glob<string>('../../assets/service-cinema/*-preview.mp4', {
  eager: true, query: '?url', import: 'default',
});
function previewSource(file: string, original: string) {
  return compactPreviews['../../assets/service-cinema/'+file+'-preview.mp4'] ?? original;
}

const choices = [
  { id: 'mental-wellness', label: 'Mental Wellbeing', description: 'Stress & emotions', Icon: Brain, video: previewSource('mental-health', mentalVideo), poster: mentalPoster },
  { id: 'financial-advisory-support', label: 'Financial Services', description: 'Money & planning', Icon: TrendingUp, video: previewSource('financial-guidance', financialVideo), poster: financialPoster },
  { id: 'lifestyle-coaching', label: 'Lifestyle Coaching', description: 'Healthier routines', Icon: Heart, video: previewSource('lifestyle-coaching', lifestyleVideo), poster: lifestylePoster },
] as const;

type HeroServiceId = (typeof choices)[number]['id'];

export function isHeroServiceId(id: string | null): id is HeroServiceId {
  return choices.some(choice => choice.id === id);
}

interface HeroServiceSelectorProps {
  services: ServiceItem[];
  onContinue: (serviceId: ServiceId, topic: string | null) => void;
}

// Attach sources only while visible and automatic motion is allowed.
// Offscreen cards and Data Saver use posters.
function startPreview(video: HTMLVideoElement, source: string): Promise<void> {
  video.loop = true;
  video.defaultMuted = true;
  video.muted = true;
  video.playsInline = true;
  video.setAttribute('muted', '');
  video.setAttribute('playsinline', '');
  video.setAttribute('webkit-playsinline', '');
  if (video.getAttribute('src') !== source) video.setAttribute('src', source);
  else if (video.error) video.load();
  return video.play();
}

function ServiceCardMedia({ source, poster, shouldPlay, startDelay }: {
  source: string;
  poster: string;
  shouldPlay: boolean;
  startDelay: number;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (!shouldPlay) {
      video.pause();
      return;
    }
    let active = true;
    const timer = window.setTimeout(() => {
      void startPreview(video, source).catch(error => {
        if (active && error?.name !== 'AbortError') video.dataset.playing = 'false';
      });
    }, startDelay);
    return () => {
      active = false;
      window.clearTimeout(timer);
      video.pause();
    };
  }, [source, shouldPlay, startDelay]);

  return (
    <span className="ths-card-media" aria-hidden="true">
      <img className="ths-card-poster" src={poster} alt="" decoding="async" />
      <video className="ths-card-video" ref={videoRef}
        data-preview-source={source} poster={poster} muted loop playsInline preload="none"
        tabIndex={-1} aria-hidden="true" onPlaying={event => {event.currentTarget.dataset.playing = 'true';}}
        onError={event => {event.currentTarget.dataset.playing = 'false';}} />
      <span className="ths-card-scrim" />
    </span>
  );
}

type NetworkPreference = {
  saveData?: boolean;
  effectiveType?: string;
  addEventListener?: (type: 'change', listener: () => void) => void;
  removeEventListener?: (type: 'change', listener: () => void) => void;
};

export function HeroServiceSelector({ services, onContinue }: HeroServiceSelectorProps) {
  const [activeId, setActiveId] = useState<HeroServiceId | null>(null);
  const groupRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  const [pageVisible, setPageVisible] = useState(false);
  const [allowAutomaticMotion, setAllowAutomaticMotion] = useState(false);
  const shouldPlay = allowAutomaticMotion && inView && pageVisible;
  const whatsapp = buildGeneralWhatsAppLink();

  useEffect(() => {
    const group = groupRef.current;
    if (!group) return;
    if (typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      setInView(Boolean(entry?.isIntersecting));
    }, { threshold: 0.05 });
    observer.observe(group);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const connection = (navigator as Navigator & { connection?: NetworkPreference }).connection;
    const updatePreferences = () => {
      const allow = !motion.matches && !connection?.saveData && !/^(slow-2g|2g)$/.test(connection?.effectiveType ?? '');
      setAllowAutomaticMotion(allow);
    };
    const updateVisibility = () => setPageVisible(!document.hidden);
    updatePreferences();
    updateVisibility();
    if (motion.addEventListener) motion.addEventListener('change', updatePreferences);
    else motion.addListener(updatePreferences);
    connection?.addEventListener?.('change', updatePreferences);
    document.addEventListener('visibilitychange', updateVisibility);
    return () => {
      if (motion.removeEventListener) motion.removeEventListener('change', updatePreferences);
      else motion.removeListener(updatePreferences);
      connection?.removeEventListener?.('change', updatePreferences);
      document.removeEventListener('visibilitychange', updateVisibility);
    };
  }, []);
  const previewId = useId();
  const choiceRefs = useRef<Partial<Record<HeroServiceId, HTMLButtonElement | null>>>({});
  const activeChoice = choices.find(choice => choice.id === activeId);
  const activeService = services.find(service => service.id === activeId);
  const isOpen = Boolean(activeChoice && activeService);

  // Show a short, read-only preview of the real service data.
  // The service detail page remains the complete source for all support areas.
  const areas = activeService?.focusAreas ?? [];
  const previewAreas = areas.slice(0, 5);
  const remaining = Math.max(0, areas.length - previewAreas.length);

  function closePreview() {
    const previousId = activeId;
    setActiveId(null);
    if (previousId) choiceRefs.current[previousId]?.focus({ preventScroll: true });
  }

  return (
    <div className="ths-selector" data-open={isOpen ? 'true' : 'false'}
      onKeyDown={event => {
        if (event.key === 'Escape' && isOpen) {
          event.preventDefault();
          closePreview();
        }
      }}>
      <div className="ths-choices" ref={groupRef} role="group" aria-label="Explore our areas of support">
        {choices.map(({ id, label, description, Icon, video, poster }, index) => {
          const available = services.some(service => service.id === id);
          const expanded = isOpen && activeId === id;
          return (
            <button key={id} type="button" className="ths-choice"
              disabled={!available} aria-expanded={expanded}
              aria-controls={expanded ? previewId : undefined}
              ref={element => { choiceRefs.current[id] = element; }}
              onClick={() => {
                if (expanded) closePreview();
                else setActiveId(id);
              }}>
              <ServiceCardMedia source={video} poster={poster} shouldPlay={shouldPlay && available} startDelay={500 + index * 650} />
              <span className="ths-choice-icon" data-service={id}>
                <Icon size={id === 'lifestyle-coaching' ? 23 : 26} strokeWidth={id === 'financial-advisory-support' ? 2 : 1.8} aria-hidden="true" />
              </span>
              <span className="ths-choice-copy">
                <span className="ths-choice-label">{label}</span>
                <span className="ths-choice-description">{description}</span>
              </span>
              <span className="ths-choice-arrow" aria-hidden="true">
                <ChevronDown size={15} strokeWidth={1.8} />
              </span>
            </button>
          );
        })}
      </div>
      <div className="ths-contact-actions">
        {whatsapp.isReady && whatsapp.deepLinkUrl && (
          <a className="ths-whatsapp-control" href={whatsapp.deepLinkUrl}
            target="_blank" rel="noopener noreferrer"
            aria-label="Chat with Thaniye on WhatsApp" title="Chat with Thaniye on WhatsApp">
            <svg viewBox="0 0 24 24" width="23" height="23" fill="currentColor" aria-hidden="true" focusable="false">
              <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.198.297-.767.966-.94 1.164-.173.198-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.52.149-.174.198-.298.297-.496.1-.199.05-.372-.025-.521-.074-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.009-.372-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.015-1.04 2.479 0 1.463 1.065 2.876 1.213 3.074.149.198 2.095 3.2 5.076 4.487.709.306 1.262.489 1.693.625.712.227 1.36.195 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347M12.05 21.75h-.004a9.86 9.86 0 0 1-5.031-1.377l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.514-5.26c.002-5.45 4.436-9.884 9.892-9.884 2.64.001 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.895 6.994c-.003 5.45-4.437 9.883-9.887 9.883m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.485 0 .142 5.343.14 11.91a11.87 11.87 0 0 0 1.59 5.954L.04 24l6.284-1.648a11.9 11.9 0 0 0 5.72 1.457h.005C18.61 23.809 23.94 18.466 23.943 11.9a11.821 11.821 0 0 0-3.48-8.447"/>
            </svg>
          </a>
        )}
      </div>

      {!choices.some(choice => services.some(service => service.id === choice.id)) && (
        <p className="ths-status" role="status">Service details are currently unavailable.</p>
      )}

      {activeChoice && activeService && (
        <div className="ths-preview" id={previewId}
          role="region" aria-label={activeChoice.label + ' — available support'}>
          {previewAreas.length ? (
            <>
              <p className="ths-preview-label">Support includes</p>
              <ul className="ths-preview-list">
                {previewAreas.map((area, index) => (
                  <li key={area + '-' + index}>{area}</li>
                ))}
              </ul>
            </>
          ) : (
            <p className="ths-preview-label">Learn more about the support available.</p>
          )}
          <div className="ths-preview-footer">
            {remaining > 0 && <p className="ths-more">+ {remaining} more on the service page</p>}
            <button type="button" className="ths-continue"
              onClick={() => onContinue(activeService.id, null)}>
              Continue <ArrowRight size={17} strokeWidth={1.8} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
