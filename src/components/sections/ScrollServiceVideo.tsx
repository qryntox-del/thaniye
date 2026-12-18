import { useEffect, useRef, useState } from 'react';
import { useReducedMotion, useScroll } from 'framer-motion';

interface ScrollServiceVideoProps {
  src: string;
  poster: string;
  still: string;
  alt: string;
}

/** Map a section's visible scroll travel to a frame; never start media playback. */
export function scrollVideoTime(progress: number, duration: number) {
  return Number.isFinite(duration) && duration > 0
    ? Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0)) * Math.max(0, duration - 1 / 12)
    : 0;
}

export function ScrollServiceVideo({ src, poster, still, alt }: ScrollServiceVideoProps) {
  const container = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const reduced = useReducedMotion();
  const [near, setNear] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const { scrollYProgress } = useScroll({ target: container, offset: ['start 90%', 'end 15%'] });
  const connection = typeof navigator !== 'undefined'
    ? (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
    : undefined;
  const staticOnly = Boolean(reduced || connection?.saveData);

  useEffect(() => {
    const node = container.current;
    if (!node || staticOnly) return;
    if (typeof IntersectionObserver === 'undefined') {
      setNear(true);
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setNear(true);
        observer.disconnect();
      }
    }, { rootMargin: '450px 0px' });
    observer.observe(node);
    return () => observer.disconnect();
  }, [staticOnly]);

  useEffect(() => {
    const media = video.current;
    if (!media || staticOnly || failed || !near) return;
    let pending = 0;
    let disposed = false;
    const seek = () => {
      pending = 0;
      if (disposed || media.readyState < 1 || media.seeking || !Number.isFinite(media.duration)) return;
      const time = scrollVideoTime(scrollYProgress.get(), media.duration);
      if (Math.abs(media.currentTime - time) >= 1 / 48) {
        try {
          media.currentTime = time;
        } catch {
          setFailed(true);
        }
      }
    };
    const schedule = () => {
      if (!disposed && !pending) pending = requestAnimationFrame(seek);
    };
    const decoded = () => {
      if (media.readyState >= 2) setReady(true);
      schedule();
    };
    const onError = () => {
      setReady(false);
      setFailed(true);
    };
    // The media element is intentionally paused for its entire lifetime.
    media.pause();
    const stopPlayback = () => media.pause();
    media.addEventListener('loadedmetadata', schedule);
    media.addEventListener('loadeddata', decoded);
    media.addEventListener('seeked', decoded);
    media.addEventListener('error', onError);
    media.addEventListener('play', stopPlayback);
    const unsubscribe = scrollYProgress.on('change', schedule);
    if (media.error) onError();
    else if (media.readyState >= 2) decoded();
    else schedule();
    return () => {
      disposed = true;
      unsubscribe();
      if (pending) cancelAnimationFrame(pending);
      media.removeEventListener('loadedmetadata', schedule);
      media.removeEventListener('loadeddata', decoded);
      media.removeEventListener('seeked', decoded);
      media.removeEventListener('error', onError);
      media.removeEventListener('play', stopPlayback);
    };
  }, [near, staticOnly, failed, scrollYProgress]);

  return (
    <div ref={container} className="service-scroll-media">
      <img src={staticOnly || failed ? still : poster} alt={alt} width={768} height={432} loading="lazy" decoding="async" />
      {near && !staticOnly && !failed && (
        <video ref={video} src={src} poster={poster}
          className={ready ? 'service-scroll-video is-ready' : 'service-scroll-video'}
          muted playsInline preload="auto" aria-hidden="true" disablePictureInPicture
          disableRemotePlayback tabIndex={-1}
        />
      )}
    </div>
  );
}
