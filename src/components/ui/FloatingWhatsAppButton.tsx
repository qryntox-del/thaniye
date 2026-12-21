import type { FC } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { MessageCircle } from 'lucide-react';
import { WHATSAPP_CONFIG } from '../../config/whatsappConfig';
import { trackEngagementEvent } from '../../integrations/analytics';
import { buildGeneralWhatsAppLink } from '../../integrations/whatsapp';
import { CALM_EASE } from './MotionPrimitives';

export const FloatingWhatsAppButton: FC = () => {
  const shouldReduceMotion = useReducedMotion();

  if (!WHATSAPP_CONFIG.floatingButtonEnabled) {
    return null;
  }

  const whatsapp = buildGeneralWhatsAppLink('official_business_floating');
  if (!whatsapp.isReady || !whatsapp.deepLinkUrl) {
    return null;
  }

  return (
    <motion.a
      href={whatsapp.deepLinkUrl}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Connect with Thaniye on WhatsApp (${whatsapp.displayNumber})`}
      onClick={() => {
        trackEngagementEvent({
          eventType: 'whatsapp_link_click',
          destinationType: 'official_business_floating',
        });
      }}
      initial={shouldReduceMotion ? false : { opacity: 0, y: 16, scale: 0.94 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: shouldReduceMotion ? 0 : 0.45, delay: 0.3, ease: CALM_EASE }}
      whileHover={shouldReduceMotion ? undefined : { y: -3, scale: 1.03 }}
      whileTap={shouldReduceMotion ? undefined : { scale: 0.97 }}
      className="th-floating-whatsapp group fixed bottom-5 right-4 z-40 inline-flex min-h-[48px] items-center gap-2.5 rounded-full bg-[#556B2F] px-4 py-3 text-sm font-semibold text-[#FFFFFF] shadow-[0_14px_30px_-10px_rgba(35,73,54,0.45)] ring-4 ring-[#E8EDDF]/90 transition-colors duration-200 hover:bg-[#234936] sm:bottom-7 sm:right-7 sm:px-5"
    >
      <MessageCircle
        className="h-5 w-5 shrink-0 transition-transform duration-200 group-hover:scale-110"
        aria-hidden="true"
      />
      <span className="sm:hidden">WhatsApp</span>
      <span className="hidden sm:inline">Chat on WhatsApp</span>
    </motion.a>
  );
};
