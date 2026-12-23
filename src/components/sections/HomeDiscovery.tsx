import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { ArrowUpRight, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import type { ConsultantProfile, ServiceId, ServiceItem } from '../../types/consultation';
import { MediaImage } from '../ui/MediaImage';
import './home-discovery.css';

const SERVICE_LABELS: Record<ServiceId, string> = {
  'mental-wellness': 'Mental Health',
  'family-relationships': 'Mental Health',
  'career-personal-growth': 'Mental Health',
  'peace-happiness': 'Mental Health',
  'financial-advisory-support': 'Financial Guidance',
  'health-lifestyle': 'Health & Lifestyle',
  'lifestyle-coaching': 'Lifestyle & Wellness',
};

function categoryFor(consultant: ConsultantProfile): string {
  return [...new Set(consultant.serviceIds.map(id => SERVICE_LABELS[id]).filter(Boolean))].join(' · ');
}

// Calculate actual snap coordinates so zoom, mobile viewport changes and
// different card widths do not affect the loop.
function snapPositions(track: HTMLDivElement): number[] {
  const bounds = track.getBoundingClientRect();
  const centered = window.matchMedia('(max-width: 700px)').matches;
  const max = Math.max(0, track.scrollWidth - track.clientWidth);
  return Array.from(track.querySelectorAll<HTMLButtonElement>('.td-person')).map(card => {
    const rect = card.getBoundingClientRect();
    const left = rect.left - bounds.left + track.scrollLeft;
    const target = centered ? left - (track.clientWidth - rect.width) / 2 : left;
    return Math.min(max, Math.max(0, target));
  });
}
function nearestPosition(targets: number[], current: number): number {
  let closest = 0;
  for (let i = 1; i < targets.length; i++) {
    if (Math.abs(targets[i] - current) < Math.abs(targets[closest] - current)) closest = i;
  }
  return closest;
}
function logicalIndex(physical: number, count: number): number {
  return ((physical % count) + count) % count;
}

function ConsultantCarousel({ people, onViewProfile }: {
  people: ConsultantProfile[];
  onViewProfile: (c: ConsultantProfile) => void;
}) {
  const count = people.length;
  const loops = count > 1;
  const trackRef = useRef<HTMLDivElement>(null);
  const visible = useRef(false);
  const keyboardFocused = useRef(false);
  const interactingUntil = useRef(0);
  const activeRef = useRef(0);
  const cachedPositions = useRef<number[]>([]);
  const settleTimer = useRef<number | undefined>(undefined);
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [active, setActive] = useState(0);
  const updateActive = useCallback((index: number) => {
    if (activeRef.current === index) return;
    activeRef.current = index;
    setActive(index);
  }, []);
  const markInteraction = () => { interactingUntil.current = Date.now() + 6000; };
  const settle = useCallback(() => {
    const track = trackRef.current;
    if (!track || !loops) return;
    const targets = cachedPositions.current;
    if (targets.length !== count * 3) return;
    const physical = nearestPosition(targets, track.scrollLeft);
    const logical = logicalIndex(physical, count);
    // The copies on either side are only a seamless visual bridge. Jump back
    // to the equivalent real slide after scrolling finishes.
    if (physical < count || physical >= count * 2) {
      track.scrollTo({ left: targets[count + logical], behavior: 'instant' });
    }
    updateActive(logical);
  }, [count, loops, updateActive]);
  const onScroll = useCallback(() => {
    const track = trackRef.current;
    if (!track || !loops) return;
    const targets = cachedPositions.current;
    if (!targets.length) return;
    updateActive(logicalIndex(nearestPosition(targets, track.scrollLeft), count));
    window.clearTimeout(settleTimer.current);
    settleTimer.current = window.setTimeout(settle, 160);
  }, [count, loops, settle, updateActive]);
  const move = useCallback((direction: -1 | 1) => {
    const track = trackRef.current;
    if (!track || !loops) return;
    window.clearTimeout(settleTimer.current);
    const targets = cachedPositions.current;
    if (targets.length !== count * 3) return;
    let current = nearestPosition(targets, track.scrollLeft);
    if (current < count || current >= count * 2) {
      current = count + logicalIndex(current, count);
      track.scrollTo({ left: targets[current], behavior: 'instant' });
    }
    track.scrollTo({ left: targets[current + direction], behavior: reduced ? 'instant' : 'smooth' });
    if (reduced) settle();
  }, [count, loops, reduced, settle]);
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const change = () => setReduced(query.matches);
    query.addEventListener('change', change);
    return () => query.removeEventListener('change', change);
  }, []);
  useLayoutEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const position = () => {
      if (!loops) return;
      const targets = snapPositions(track);
      cachedPositions.current = targets;
      const target = targets[count + Math.min(activeRef.current, count - 1)];
      if (target !== undefined) track.scrollTo({ left: target, behavior: 'instant' });
    };
    updateActive(0);
    position();
    const resize = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(position) : null;
    resize?.observe(track);
    window.addEventListener('resize', position);
    const observer = typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver(entries => {
      visible.current = entries.some(entry => entry.isIntersecting);
    }, { threshold: 0.15 }) : null;
    if (observer) observer.observe(track); else visible.current = true;
    return () => {
      resize?.disconnect();
      observer?.disconnect();
      window.removeEventListener('resize', position);
      window.clearTimeout(settleTimer.current);
    };
  }, [count, loops, updateActive]);
  useEffect(() => {
    if (paused || reduced || !loops) return;
    const timer = window.setInterval(() => {
      if (visible.current && !document.hidden && !keyboardFocused.current && Date.now() >= interactingUntil.current) move(1);
    }, 3500);
    return () => window.clearInterval(timer);
  }, [paused, reduced, loops, move]);
  const focusSlide = (index: number) => {
    const track = trackRef.current;
    if (!track || !loops) return;
    const target = cachedPositions.current[count + index];
    if (target === undefined) return;
    markInteraction();
    track.scrollTo({ left: target, behavior: reduced ? 'instant' : 'smooth' });
  };
  const slides = loops ? [...people, ...people, ...people] : people;
  const carouselStyle = { '--td-max-width': `${count * 220 + Math.max(0, count - 1) * 16}px` } as CSSProperties;

  return <div className="td-carousel" style={carouselStyle} role="region" aria-roledescription="carousel" aria-label="Consultant profiles"
    onFocus={e => { keyboardFocused.current = e.target.matches(':focus-visible'); }}
    onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) keyboardFocused.current = false; }}>
    <div className="td-track" ref={trackRef} data-single={!loops} onScroll={onScroll}
      onPointerDown={() => { keyboardFocused.current = false; markInteraction(); }} onTouchStart={markInteraction} onWheel={markInteraction}>
      {slides.map((c, i) => {
        const copy = loops && (i < count || i >= count * 2);
        const category = categoryFor(c);
        // Public profiles are verified by the directory. Never infer a
        // qualification from specialization or service category.
        const qualifications = c.isVerified ? (c.qualifications ?? []).filter(q => q.trim()).join(' · ') : '';
        return <button type="button" key={`${c.id}-${i}`} onClick={() => onViewProfile(c)} className="td-person"
          tabIndex={copy ? -1 : 0} aria-hidden={copy ? true : undefined}
          aria-label={['View profile: ' + c.fullName, category, qualifications].filter(Boolean).join(', ')}>
          <MediaImage url={c.photoUrl} revision={c.photoRevision} alt={c.fullName} person className="td-photo" />
          <span className="td-person-caption">
            <span className="td-person-identity">
              {category && <span className="td-category" title={category}>{category}</span>}
              <span className="td-person-name">{c.fullName}</span>
              {qualifications && <span className="td-qualification" title={qualifications}>{qualifications}</span>}
            </span>
            <span className="td-profile-arrow"><ArrowUpRight size={17} aria-hidden="true" /></span>
          </span>
        </button>;
      })}
    </div>
    {loops && <div className="td-carousel-controls">
      <div className="td-carousel-position" aria-label={`Consultant ${active + 1} of ${count}`}>
        {count <= 8 ? people.map((c, i) => <button type="button" key={c.id} className="td-dot"
          aria-label={'Go to ' + c.fullName} aria-current={active === i ? 'true' : undefined} onClick={() => focusSlide(i)} />)
          : <span>{active + 1} / {count}</span>}
      </div>
      <div className="td-carousel-navigation">
        <button type="button" className="td-control" aria-label="Previous consultant" onClick={() => { markInteraction(); move(-1); }}><ChevronLeft size={20} aria-hidden="true" /></button>
        <button type="button" className="td-control" aria-label="Next consultant" onClick={() => { markInteraction(); move(1); }}><ChevronRight size={20} aria-hidden="true" /></button>
        {!reduced && <button type="button" className="td-control td-motion-control" aria-label={paused ? 'Play carousel motion' : 'Pause carousel motion'}
          onClick={() => { setPaused(value => !value); interactingUntil.current = 0; }}>
          {paused ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}
        </button>}
      </div>
    </div>}
  </div>;
}

export function HomeDiscovery({ services, consultants, onViewProfile }: {
  services: ServiceItem[];
  consultants: ConsultantProfile[];
  onViewProfile: (c: ConsultantProfile) => void;
}) {
  const [index, setIndex] = useState(0);
  const people = useMemo(() => consultants.filter(c => c.isActive), [consultants]);
  const options = services.filter(s => ['mental-wellness', 'financial-advisory-support', 'lifestyle-coaching'].includes(s.id));
  const selected = options[index] ?? options[0];
  return <>
    <section className="td-discovery">
      <div className="td-heading">
        <div><p className="odyssey-label">People who are here for you</p><h2>Meet our consultants</h2></div>
        <a href="/consultants">View all consultants ↗</a>
      </div>
      {people.length > 0 ? <ConsultantCarousel key={people.map(c => c.id).join('|')} people={people} onViewProfile={onViewProfile} /> : <p>Explore our consultant directory.</p>}
    </section>
    <section className="td-discovery" id="service-preview">
      <p className="odyssey-label">Support that fits your life</p>
      <h2>Where would you like to begin?</h2>
      <div className="td-service-grid">
        <div>{options.map((s, i) => <button key={s.id} aria-pressed={selected?.id === s.id} onClick={() => setIndex(i)} className="td-service-option">{s.title}<span>↗</span></button>)}</div>
        {selected && <div className="td-service-detail"><p className="odyssey-label">{selected.title}</p><h3>{selected.summary}</h3><p>{selected.description}</p><a className="odyssey-button odyssey-button-primary" href="/services">Explore services ↗</a></div>}
      </div>
    </section>
  </>;
}
