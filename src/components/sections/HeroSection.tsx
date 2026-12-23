import type { FC } from 'react';
import { ArrowDown } from 'lucide-react';
import heroImage from '../../assets/odyssey/hero-pavilion.webp';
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
  return (
    <section id="home" className="odyssey-hero" aria-labelledby="odyssey-hero-title">
      <div className="odyssey-hero-art">
        <img
          src={heroImage}
          alt="Illustrated 3D character in a sunlit olive-lined pavilion beside a reflective pool"
          className="odyssey-hero-image"
          fetchPriority="high"
          width={1376}
          height={768}
          decoding="async"
        />
        <div className="odyssey-hero-wash" aria-hidden="true" />
        <OdysseyRipples variant="hero" />
      </div>
      <div className="odyssey-hero-copy">
        <p className="odyssey-label">Welcome to Thaniye</p>
        <h1 id="odyssey-hero-title">You don't have to<br className="odyssey-desktop-break" /> <em>face it alone.</em></h1>
        <p className="odyssey-hero-description">Thaniye is your space for mental wellbeing, financial clarity and healthier living. Find the right support, at your own pace.</p>
        <HeroServiceSelector services={services} onContinue={onSelectService} />
      </div>
      <div className="odyssey-hero-bottom">
        <a href="#about" className="odyssey-scroll-link">
          <span className="odyssey-scroll-icon"><ArrowDown size={17} aria-hidden="true" /></span>
          <span>Discover Thaniye</span>
        </a>
        
      </div>
    </section>
  );
};
