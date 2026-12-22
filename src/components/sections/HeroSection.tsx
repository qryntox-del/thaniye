import { useRef, type FC } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { ArrowDown } from 'lucide-react';
import heroImage from '../../assets/odyssey/hero-pavilion.webp';
import { CALM_EASE } from '../ui/MotionPrimitives';
import { OdysseyRipples } from '../ui/OdysseyRipples';
import type { ServiceId, ServiceItem } from '../../types/consultation';
import { HeroServiceSelector } from './HeroServiceSelector';

interface HeroSectionProps {
  onConnectClick: () => void;
  summary: string;
  services: ServiceItem[];
  onSelectService: (serviceId: ServiceId, topic: string | null) => void;
}

export const HeroSection: FC<HeroSectionProps> = ({ services, onSelectService }) => {
  const stageRef = useRef<HTMLElement | null>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: stageRef,
    offset: ['start start', 'end start'],
  });
  const cameraScale = useTransform(scrollYProgress, [0, 1], [1.015, 1.15]);
  const cameraY = useTransform(scrollYProgress, [0, 1], ['0%', '4%']);

  return (
    <section ref={stageRef} id="home" className="odyssey-hero" aria-labelledby="odyssey-hero-title">
      <div className="odyssey-hero-art">
        <motion.img
          src={heroImage}
          alt="Illustrated 3D character in a sunlit olive-lined pavilion beside a reflective pool"
          className="odyssey-hero-image"
          fetchPriority="high"
          width={1376}
          height={768}
          style={{ scale: reduced ? 1 : cameraScale, y: reduced ? 0 : cameraY }}
        />
        <div className="odyssey-hero-wash" aria-hidden="true" />
        <OdysseyRipples variant="hero" />
      </div>
      <motion.div
        className="odyssey-hero-copy"
        initial={reduced ? false : { opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduced ? 0 : 0.8, ease: CALM_EASE }}
      >
        <p className="odyssey-label">Welcome to Thaniye</p>
        <h1 id="odyssey-hero-title">You don't have to<br className="odyssey-desktop-break" /> <em>face it alone.</em></h1>
        <p className="odyssey-hero-description">Thaniye is your space for mental wellbeing, financial clarity and healthier living. Find the right support, at your own pace.</p>
        <HeroServiceSelector services={services} onContinue={onSelectService} />
      </motion.div>
      <div className="odyssey-hero-bottom">
        <a href="#about" className="odyssey-scroll-link">
          <span className="odyssey-scroll-icon"><ArrowDown size={17} aria-hidden="true" /></span>
          <span>Discover Thaniye</span>
        </a>
        
      </div>
    </section>
  );
};
