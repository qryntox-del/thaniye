import { useRef, type FC } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { ArrowDown, MessageCircleHeart } from 'lucide-react';
import heroImage from '../../assets/odyssey/hero-pavilion.webp';
import { trackEngagementEvent } from '../../integrations/analytics';
import { buildGeneralWhatsAppLink } from '../../integrations/whatsapp';
import { CALM_EASE } from '../ui/MotionPrimitives';
import { OdysseyRipples } from '../ui/OdysseyRipples';

interface HeroSectionProps {
  onConnectClick: () => void;
  summary: string;
}

export const HeroSection: FC<HeroSectionProps> = ({ onConnectClick, summary }) => {
  const stageRef = useRef<HTMLElement | null>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: stageRef,
    offset: ['start start', 'end start'],
  });
  const cameraScale = useTransform(scrollYProgress, [0, 1], [1.015, 1.15]);
  const cameraY = useTransform(scrollYProgress, [0, 1], ['0%', '4%']);
  const generalWhatsApp = buildGeneralWhatsAppLink('official_business_general');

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
        <p className="odyssey-label">Online wellbeing &amp; professional support</p>
        <h1 id="odyssey-hero-title">You don't have to<br className="odyssey-desktop-break" /> <em>face it alone.</em></h1>
        <p className="odyssey-hero-description">{summary}</p>
        <div className="odyssey-actions">
          <button type="button" className="odyssey-button odyssey-button-primary" onClick={onConnectClick}>Request an appointment</button>
          {generalWhatsApp.isReady && generalWhatsApp.deepLinkUrl ? (
            <a className="odyssey-button odyssey-button-secondary" href={generalWhatsApp.deepLinkUrl} target="_blank" rel="noopener noreferrer" onClick={() => trackEngagementEvent({ eventType: 'whatsapp_link_click', destinationType: 'official_business_general' })}>
              <MessageCircleHeart size={19} aria-hidden="true" />
              Connect on WhatsApp
            </a>
          ) : (
            <a className="odyssey-button odyssey-button-secondary" href="#services">Explore services</a>
          )}
        </div>
      </motion.div>
      <div className="odyssey-hero-bottom">
        <a href="#services" className="odyssey-scroll-link">
          <span className="odyssey-scroll-icon"><ArrowDown size={17} aria-hidden="true" /></span>
          <span>Explore our services</span>
        </a>
        
      </div>
    </section>
  );
};
