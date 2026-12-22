import type { FC } from 'react';
import { MessageCircle } from 'lucide-react';
import { SITE_CONFIG } from '../../config/siteConfig';
import { buildGeneralWhatsAppLink } from '../../integrations/whatsapp';
import { Reveal } from '../ui/MotionPrimitives';

interface CtaSectionProps {
  onOpenSupport: () => void;
}

export const CtaSection: FC<CtaSectionProps> = ({ onOpenSupport }) => {
  const { email, hours, location } = SITE_CONFIG.contact;
  const generalWhatsApp = buildGeneralWhatsAppLink('official_business_general');

  return (
    <section id="contact" className="odyssey-contact">
      <Reveal className="odyssey-contact-inner">
        <p className="odyssey-label">Contact us</p>
        <h2>We are here to help you get started.</h2>
        <p className="odyssey-contact-description">Have a question or need help choosing a service? Contact the Thaniye team.</p>
        <div className="odyssey-actions">
          <button type="button" className="odyssey-button odyssey-button-primary" onClick={onOpenSupport}>Get Support</button>
          {generalWhatsApp.isReady && generalWhatsApp.deepLinkUrl && (
            <button type="button" className="odyssey-button odyssey-button-secondary" onClick={onOpenSupport}>
              <MessageCircle size={19} aria-hidden="true" />
              WhatsApp Support
            </button>
          )}
        </div>
        {(generalWhatsApp.isReady || email || hours || location) && (
          <div className="odyssey-contact-details">
            {generalWhatsApp.isReady && generalWhatsApp.deepLinkUrl && (
              <div>
                <span>Official WhatsApp</span>
                <strong>{generalWhatsApp.displayNumber}</strong>
              </div>
            )}
            <a href={'tel:+'+SITE_CONFIG.contact.whatsappNormalized}><span>Call us</span><strong>{SITE_CONFIG.contact.whatsappDisplay}</strong></a>
            {email && <div><span>Email</span><strong>{email}</strong></div>}
            {hours && <div><span>Hours</span><strong>{hours}</strong></div>}
            {location && <div><span>Sessions</span><strong>{location}</strong></div>}
          </div>
        )}
      </Reveal>
    </section>
  );
};
