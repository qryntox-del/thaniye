import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { Pause, Play, RotateCcw } from 'lucide-react';

interface CinematicServiceVideoProps {
  src: string;
  poster: string;
  alt: string;
}

/** Time-based, muted inline playback; scrolling controls visibility, not playback time. */
export function CinematicServiceVideo({ src, poster, alt }: CinematicServiceVideoProps) {
  const host = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const reduced = useReducedMotion();
  const [near, setNear] = useState(false);
  const [inView, setInView] = useState(false);
  const [pageVisible, setPageVisible] = useState(() => typeof document === 'undefined' || !document.hidden);
  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const [failed, setFailed] = useState(false);
  const connection = typeof navigator !== 'undefined'
    ? (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
    : undefined;
  const staticOnly = Boolean(reduced || connection?.saveData);

  useEffect(() => {
    const node = host.current;
    if (!node) return;
    // Fall back to a manual play control if the visibility API is unavailable.
    if (typeof IntersectionObserver === 'undefined') {
      setNear(true);
      return;
    }
    const preload = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setNear(true);
        preload.disconnect();
      }
    }, { rootMargin: '120px 0px' });
    const visibility = new IntersectionObserver((entries) => {
      const entry = entries[entries.length - 1];
      if (entry) setInView(entry.isIntersecting && entry.intersectionRatio >= 0.15);
    }, { threshold: [0, 0.15] });
    preload.observe(node);
    visibility.observe(node);
    return () => {
      preload.disconnect();
      visibility.disconnect();
    };
  }, [staticOnly]);

  useEffect(() => {
    const update = () => setPageVisible(!document.hidden);
    update();
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, []);

  useEffect(() => {
    const media = video.current;
    if (!media || failed) return; media.defaultMuted = true; media.setAttribute("muted", ""); media.setAttribute("playsinline", ""); media.setAttribute("webkit-playsinline", "");
    media.muted = true;
    if (!inView || !pageVisible || userPaused) {
      media.pause();
      return;
    }
    if (staticOnly) return; // Replay an already finished story when the viewer comes back to its section.
    if (media.ended) media.currentTime = 0;
    // If a browser blocks autoplay, preserve the poster and manual Play button.
    void media.play().catch(() => {});
    return () => media.pause();
  }, [near, inView, pageVisible, userPaused, failed, staticOnly]);

  function togglePlayback() {
    const media = video.current;
    if (!media) return;
    if (!media.paused && !media.ended) {
      setUserPaused(true);
      media.pause();
      return;
    }
    setUserPaused(false);
    if (media.ended) media.currentTime = 0;
    media.muted = true;
    // Run directly in the user gesture for browsers that require an interaction.
    void media.play().catch(() => {});
  }

  return (
    <div ref={host} className="service-cinema-media">
      <img src={poster} alt={alt} width={1280} height={720} loading="lazy" decoding="async" />
      {near && !failed && <>
        <video ref={video} src={src} poster={poster}
          className="service-cinema-video" muted playsInline loop autoPlay={inView && pageVisible && !userPaused && !staticOnly} preload={staticOnly ? "none" : "auto"} onCanPlay={(event) => { if (inView && pageVisible && !userPaused && !staticOnly) { event.currentTarget.muted = true; void event.currentTarget.play().catch(() => {}); } }}
          aria-hidden="true" disablePictureInPicture disableRemotePlayback tabIndex={-1}
          onPlay={() => { setPlaying(true); setEnded(false); }}
          onPause={() => setPlaying(false)}
          onEnded={() => { setPlaying(false); setEnded(true); }}
          onError={() => { setFailed(true); setPlaying(false); }}
        />
        <button
          type="button"
          className="service-cinema-toggle"
          aria-label={playing ? 'Pause video' : ended ? 'Replay video' : 'Play video'}
          title={playing ? 'Pause video' : ended ? 'Replay video' : 'Play video'}
          onClick={togglePlayback}
        >
          {playing ? <Pause size={19} aria-hidden="true" /> : ended ? <RotateCcw size={19} aria-hidden="true" /> : <Play size={19} aria-hidden="true" />}
        </button>
      </>}
    </div>
  );
}


