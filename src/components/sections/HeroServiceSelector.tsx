import { useEffect, useId, useRef, useState } from 'react';
import { ArrowRight, Brain, ChevronDown, HeartPulse, Pause, PieChart, Play } from 'lucide-react';
import type { ServiceId, ServiceItem } from '../../types/consultation';
import mentalVideo from '../../assets/service-cinema/mental-health.mp4';
import mentalPoster from '../../assets/service-cinema/mental-health.webp';
import financialVideo from '../../assets/service-cinema/financial-guidance.mp4';
import financialPoster from '../../assets/service-cinema/financial-guidance.webp';
import lifestyleVideo from '../../assets/service-cinema/lifestyle-coaching.mp4';
import lifestylePoster from '../../assets/service-cinema/lifestyle-coaching.webp';
import './hero-service-selector.css';

const choices = [
  { id: 'mental-wellness', label: 'Mental Wellbeing', description: 'Stress & emotions', Icon: Brain, video: mentalVideo, poster: mentalPoster },
  { id: 'financial-advisory-support', label: 'Financial Services', description: 'Money & planning', Icon: PieChart, video: financialVideo, poster: financialPoster },
  { id: 'lifestyle-coaching', label: 'Healthy Living', description: 'Healthier routines', Icon: HeartPulse, video: lifestyleVideo, poster: lifestylePoster },
] as const;

type HeroServiceId = (typeof choices)[number]['id'];

export function isHeroServiceId(id: string | null): id is HeroServiceId {
  return choices.some(choice => choice.id === id);
}

interface HeroServiceSelectorProps {
  services: ServiceItem[];
  onContinue: (serviceId: ServiceId, topic: string | null) => void;
}

// Decorative, muted media. Do not attach the MP4 source until playback is
// requested while the cards are visible. The matching WebP remains as fallback.
function ServiceCardMedia({ source, poster, shouldPlay, startDelay }: {
  source: string;
  poster: string;
  shouldPlay: boolean;
  startDelay: number;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!shouldPlay || failed || loaded) return;
    const timer = window.setTimeout(() => setLoaded(true), startDelay);
    return () => window.clearTimeout(timer);
  }, [shouldPlay, failed, loaded, startDelay]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !loaded || failed) return;
    if (!shouldPlay) {
      video.pause();
      return;
    }
    video.muted = true;
    // A browser can block autoplay. Keep the poster rather than displaying
    // an error or requesting sound.
    void video.play().catch(() => {});
    return () => video.pause();
  }, [loaded, failed, shouldPlay]);

  return (
    <span className="ths-card-media" aria-hidden="true">
      <img className="ths-card-poster" src={poster} alt="" decoding="async" />
      {loaded && !failed && (
        <video className="ths-card-video" ref={videoRef}
          src={source} poster={poster} muted loop playsInline preload="none"
          tabIndex={-1} aria-hidden="true" onError={() => setFailed(true)} />
      )}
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
  const [playPreference, setPlayPreference] = useState<boolean | null>(null);
  const wantsPlayback = playPreference ?? allowAutomaticMotion;
  const shouldPlay = wantsPlayback && inView && pageVisible;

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
      const allow = !motion.matches && !connection?.saveData && !/^(slow-2g|2g|3g)$/.test(connection?.effectiveType ?? '');
      setAllowAutomaticMotion(allow);
      // Respect a newly enabled system preference until the visitor
      // deliberately chooses Play previews again.
      if (!allow) setPlayPreference(null);
    };
    const updateVisibility = () => setPageVisible(!document.hidden);
    updatePreferences();
    updateVisibility();
    motion.addEventListener('change', updatePreferences);
    connection?.addEventListener?.('change', updatePreferences);
    document.addEventListener('visibilitychange', updateVisibility);
    return () => {
      motion.removeEventListener('change', updatePreferences);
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
              <ServiceCardMedia source={video} poster={poster} shouldPlay={shouldPlay && available} startDelay={playPreference === true ? 0 : 800 + index * 250} />
              <span className="ths-choice-icon">
                <Icon size={26} strokeWidth={1.7} aria-hidden="true" />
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
      <div className="ths-motion-actions">
        <button type="button" className="ths-motion-control" onClick={() => setPlayPreference(!wantsPlayback)}>
          {wantsPlayback ? <Pause size={13} fill="currentColor" aria-hidden="true" /> : <Play size={13} fill="currentColor" aria-hidden="true" />}
          {wantsPlayback ? 'Pause previews' : 'Play previews'}
        </button>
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
