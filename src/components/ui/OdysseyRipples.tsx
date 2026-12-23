import { useEffect, useRef } from 'react';

interface OdysseyRipplesProps {
  variant?: 'hero' | 'scene';
}

/** CSS-based ambient water rings; decorative, no pointer or focus trap. */
export function OdysseyRipples({ variant = 'scene' }: OdysseyRipplesProps) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = host.current;
    if (!node) return;
    let visible = typeof IntersectionObserver === 'undefined';
    const sync = () => {
      node.dataset.ambientActive = String(visible && !document.hidden);
    };
    const observer = typeof IntersectionObserver === 'undefined' ? null :
      new IntersectionObserver(([entry]) => {
        visible = Boolean(entry?.isIntersecting);
        sync();
      });
    observer?.observe(node);
    document.addEventListener('visibilitychange', sync);
    sync();
    return () => {
      observer?.disconnect();
      document.removeEventListener('visibilitychange', sync);
    };
  }, []);
  return (
    <div ref={host} className={`odyssey-water odyssey-water-${variant}`} aria-hidden="true">
      <span className="odyssey-ring" />
      <span className="odyssey-ring" />
      <span className="odyssey-ring" />
      <span className="odyssey-mote odyssey-mote-one" />
      <span className="odyssey-mote odyssey-mote-two" />
    </div>
  );
}
