import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { Pause, Play } from 'lucide-react';

interface CinematicServiceVideoProps {
  src: string;
  poster: string;
  alt: string;
}

export function CinematicServiceVideo({
  src, poster, alt
}: CinematicServiceVideoProps) {
  const host = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const manualPause = useRef(false);
  const visible = useRef(false);
  const manualPlay = useRef(false);
  const reduced = useReducedMotion();
  const [near, setNear] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);

  const [lowBandwidth, setLowBandwidth] = useState(false);
  useEffect(() => {
    const conn = (navigator as Navigator & {connection?: { saveData?: boolean; effectiveType?: string; addEventListener?: (type: string, cb: () => void) => void; removeEventListener?: (type: string, cb: () => void) => void }}).connection;
    const sync = () => setLowBandwidth(Boolean(conn?.saveData || /^(slow-2g|2g|3g)$/.test(conn?.effectiveType ?? '')));
    sync(); conn?.addEventListener?.('change', sync);
    return () => conn?.removeEventListener?.('change', sync);
  }, []);
  useEffect(() => {
    const media = video.current;
    const node = host.current;

    if (!media || !node) return;
    if (typeof IntersectionObserver === 'undefined') { visible.current = true; return; }
    const preloadObserver = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !reduced && !lowBandwidth) { setNear(true); preloadObserver.disconnect(); }
    }, { rootMargin: '240px' });
    preloadObserver.observe(node);

    media.defaultMuted = true;
    media.muted = true;
    media.playsInline = true;
    media.setAttribute('muted', '');
    media.setAttribute('playsinline', '');
    media.setAttribute('webkit-playsinline', '');

    const syncPlayback = () => {
      if (!visible.current || document.hidden) {
        media.pause();
        return;
      }

      if (manualPause.current) return;
      if ((reduced || lowBandwidth) && !manualPlay.current) { media.pause(); return; }

      media.muted = true;

      if (media.paused) {
        media.play().catch((error) => {
          console.warn('Video autoplay:', error.name);
        });
      }
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        visible.current = entry.isIntersecting;
        syncPlayback();
      },
      { threshold: 0.05 }
    );

    observer.observe(node);

    media.addEventListener('canplay', syncPlayback);
    media.addEventListener('loadeddata', syncPlayback);
    document.addEventListener('visibilitychange', syncPlayback);
    window.addEventListener('pageshow', syncPlayback);

    return () => {
      observer.disconnect();
      preloadObserver.disconnect();
      media.removeEventListener('canplay', syncPlayback);
      media.removeEventListener('loadeddata', syncPlayback);
      document.removeEventListener('visibilitychange', syncPlayback);
      window.removeEventListener('pageshow', syncPlayback);
    };
  }, [src, reduced, near, lowBandwidth]);

  function togglePlayback() {
    const media = video.current;
    if (!media) return;
    if (!near) { setNear(true); media.src = src; }

    if (!media.paused) {
      manualPause.current = true;
      media.pause();
    } else {
      manualPause.current = false;
      manualPlay.current = true;
      media.muted = true;
      media.play().catch(console.warn);
    }
  }

  return (
    <div ref={host} className="service-cinema-media">
      <img
        src={poster}
        alt={alt}
        width={1280}
        height={720}
        loading="lazy"
        decoding="async"
      />

      <video
        ref={video}
        src={near ? src : undefined}
        poster={poster}
        className="service-cinema-video"
        muted
        playsInline
        loop
        preload={near ? "metadata" : "none"}
        aria-hidden="true"
        disablePictureInPicture
        disableRemotePlayback
        tabIndex={-1}
        onPlaying={event => { event.currentTarget.dataset.playing = "true"; setPlaying(true); }}
        onPause={() => setPlaying(false)}
        onError={() => {
          setFailed(true);
          setPlaying(false);
        }}
        style={failed ? { display: 'none' } : undefined}
      />

      {!failed && (
        <button
          type="button"
          className="service-cinema-toggle"
          aria-label={playing ? 'Pause video' : 'Play video'}
          title={playing ? 'Pause video' : 'Play video'}
          onClick={togglePlayback}
        >
          {playing ? <Pause size={19} /> : <Play size={19} />}
        </button>
      )}
    </div>
  );
}
