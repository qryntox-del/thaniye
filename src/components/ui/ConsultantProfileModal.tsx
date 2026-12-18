import { useEffect, type FC } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  CheckCircle2,
  Globe,
  MessageCircle,
  X,
} from 'lucide-react';
import { trackEngagementEvent } from '../../integrations/analytics';
import { buildConsultantWhatsAppLink } from '../../integrations/whatsapp';
import type {
  ConsultantProfile,
  ServiceId,
  ServiceItem,
} from '../../types/consultation';
import { MediaImage } from './MediaImage';
import { CALM_EASE } from './MotionPrimitives';

interface ConsultantProfileModalProps {
  consultant: ConsultantProfile | null;
  services: ServiceItem[];
  activeServiceId?: ServiceId;
  onClose: () => void;
}

export const ConsultantProfileModal: FC<ConsultantProfileModalProps> = ({
  consultant,
  services,
  activeServiceId,
  onClose,
}) => {
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    if (!consultant) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [consultant, onClose]);

  const getServiceTitle = (id: ServiceId): string =>
    services.find((service) => service.id === id)?.title ?? id;

  const primaryService = consultant
    ? services.find((s) => s.id === activeServiceId && consultant.serviceIds.includes(s.id)) ??
      services.find((s) => consultant.serviceIds.includes(s.id))
    : undefined;

  const whatsapp = consultant
    ? buildConsultantWhatsAppLink(consultant, primaryService)
    : null;

  return (
    <AnimatePresence>
      {consultant && (
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: shouldReduceMotion ? 0 : 0.2 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C2A22]/45 p-4 backdrop-blur-xs"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="consultant-profile-modal-title"
            initial={
              shouldReduceMotion
                ? false
                : { opacity: 0, y: 14, scale: 0.985 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.985 }}
            transition={{
              duration: shouldReduceMotion ? 0 : 0.26,
              ease: CALM_EASE,
            }}
            onClick={(event) => event.stopPropagation()}
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-[#E2E5D9] bg-[#FAF9F4] p-6 shadow-xl sm:p-8"
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#E2E5D9] pb-5">
              <div className="flex items-center gap-4">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-[#E2E5D9] bg-[#FFFFFF] text-[#556B2F]">
                  <MediaImage url={consultant.photoUrl} revision={consultant.photoRevision} alt={consultant.fullName} person className="h-full w-full" />
                </div>
                <div>
                  <h2
                    id="consultant-profile-modal-title"
                    className="font-display text-2xl font-semibold text-[#234936] sm:text-3xl"
                  >
                    {consultant.fullName}
                  </h2>
                  <p className="mt-0.5 text-sm font-medium text-[#556B2F]">
                    {consultant.specialization}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close consultant profile"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#E2E5D9] bg-[#FFFFFF] text-[#234936] transition-colors hover:border-[#556B2F] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5">
              <p className="text-[15px] leading-relaxed text-[#4A5950]">
                {consultant.bio}
              </p>
            </div>

            <div className="mt-6">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#234936]">
                Areas of Support
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {consultant.serviceIds.map((serviceId) => (
                  <span
                    key={serviceId}
                    className="rounded-full border border-[#E2E5D9] bg-[#FFFFFF] px-3 py-1 text-xs font-medium text-[#234936]"
                  >
                    {getServiceTitle(serviceId)}
                  </span>
                ))}
              </div>
            </div>

            <div className="mt-6 space-y-2.5 rounded-2xl border border-[#E2E5D9] bg-[#FFFFFF] p-4 text-sm text-[#4A5950]">
              <p className="font-semibold text-[#234936]">
                {consultant.feeInr != null
                  ? new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(consultant.feeInr) + ' per session'
                  : 'Contact for consultation fee'}
                {consultant.durationMinutes != null ? ' · ' + consultant.durationMinutes + ' min' : ''}
              </p>
              <p>Availability: {consultant.availabilityStatus === 'available' ? 'Accepting enquiries' : consultant.availabilityStatus === 'unavailable' ? 'Currently unavailable' : 'By appointment'}. Confirm fee and timing with Thaniye.</p>
              {consultant.languages.length > 0 && (
                <p className="flex items-center gap-2.5">
                  <Globe
                    className="h-4 w-4 shrink-0 text-[#556B2F]"
                    aria-hidden="true"
                  />
                  <span>Languages: {consultant.languages.join(', ')}</span>
                </p>
              )}
              {consultant.isVerified && typeof consultant.experienceYears === 'number' && Number.isFinite(consultant.experienceYears) && consultant.experienceYears >= 0 && (
                <p>Experience: {consultant.experienceYears} {consultant.experienceYears === 1 ? 'year' : 'years'}</p>
              )}
              {consultant.isVerified &&
                consultant.qualifications &&
                consultant.qualifications.length > 0 && (
                  <p className="flex items-center gap-2.5">
                    <CheckCircle2
                      className="h-4 w-4 shrink-0 text-[#556B2F]"
                      aria-hidden="true"
                    />
                    <span>{consultant.qualifications.join(' · ')}</span>
                  </p>
                )}
            </div>

            {whatsapp?.fallbackNote && (
              <p className="mt-4 text-xs text-[#4A5950]">
                Individual consultant number is unavailable; this connects via{' '}
                <span className="font-medium text-[#234936]">
                  {whatsapp.fallbackNote}
                </span>
                .
              </p>
            )}

            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              {whatsapp?.isReady && whatsapp.deepLinkUrl && (
                <a
                  href={whatsapp.deepLinkUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    trackEngagementEvent({
                      eventType: 'whatsapp_link_click',
                      serviceId: primaryService?.id,
                      consultantId: consultant.id,
                      destinationType: whatsapp.destinationType,
                    });
                  }}
                  className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-full bg-[#556B2F] px-5 py-3 text-sm font-semibold text-[#FFFFFF] transition-colors hover:bg-[#234936]"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  <span>{whatsapp.buttonLabel}</span>
                </a>
              )}

              <button
                type="button"
                onClick={onClose}
                className="inline-flex min-h-[46px] items-center justify-center rounded-full border border-[#E2E5D9] bg-[#FFFFFF] px-6 py-3 text-sm font-semibold text-[#234936] transition-colors hover:border-[#234936] cursor-pointer"
              >
                Close
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
