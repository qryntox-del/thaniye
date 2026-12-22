import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { ArrowRight, Brain, ChevronDown, Heart, Pause, Play, TrendingUp } from 'lucide-react';
import type { ServiceId, ServiceItem } from '../../types/consultation';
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

// A real video node exists before the visitor taps Play. The video source
// is only attached on demand, so offscreen cards and Data Saver use posters.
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

function ServiceCardMedia({ source, poster, shouldPlay, startDelay, onBlocked }: {
  source: string;
  poster: string;
  shouldPlay: boolean;
  startDelay: number;
  onBlocked: () => void;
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
        if (active && error?.name !== 'AbortError') onBlocked();
      });
    }, startDelay);
    return () => {
      active = false;
      window.clearTimeout(timer);
      video.pause();
    };
  }, [source, shouldPlay, startDelay, onBlocked]);

  return (
    <span className="ths-card-media" aria-hidden="true">
      <img className="ths-card-poster" src={poster} alt="" decoding="async" />
      <video className="ths-card-video" ref={videoRef}
        data-preview-source={source} poster={poster} muted loop playsInline preload="none"
        tabIndex={-1} aria-hidden="true" onPlaying={event => {event.currentTarget.style.opacity = '';}}
        onError={event => {event.currentTarget.style.opacity = '0';onBlocked();}} />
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
  const [blocked, setBlocked] = useState(false);
  const onBlocked = useCallback(() => setBlocked(true), []);
  const wantsPlayback = playPreference ?? allowAutomaticMotion;
  const shouldPlay = wantsPlayback && inView && pageVisible;
  const pauseAvailable = wantsPlayback && !blocked;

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
      const allow = !motion.matches && !connection?.saveData;
      setAllowAutomaticMotion(allow);
      // Respect a newly enabled system preference until the visitor
      // deliberately chooses Play previews again.
      if (!allow) { setPlayPreference(null); setBlocked(false); }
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

  function togglePlayback() {
    const videos = groupRef.current?.querySelectorAll<HTMLVideoElement>('video[data-preview-source]');
    setBlocked(false);
    if (pauseAvailable) {
      setPlayPreference(false);
      videos?.forEach(video => video.pause());
      return;
    }
    setPlayPreference(true);
    // Invoke play() directly inside the click event for iOS autoplay policies.
    videos?.forEach(video => {
      const source = video.dataset.previewSource;
      if (source && !video.closest('button')?.disabled) {
        void startPreview(video, source).catch(error => {
          if (error?.name !== 'AbortError') onBlocked();
        });
      }
    });
  }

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
              <ServiceCardMedia source={video} poster={poster} shouldPlay={shouldPlay && available} startDelay={200 + index * 550} onBlocked={onBlocked} />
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
      <div className="ths-motion-actions">
        <button type="button" className="ths-motion-control"
          style={{ width: 32, height: 32, padding: 0 }}
          aria-label={pauseAvailable ? 'Pause service videos' : 'Play service videos'}
          title={pauseAvailable ? 'Pause service videos' : 'Play service videos'}
          onClick={togglePlayback}>
          {pauseAvailable ? <Pause size={13} fill="currentColor" aria-hidden="true" /> : <Play size={13} fill="currentColor" aria-hidden="true" />}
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
