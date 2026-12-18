import type { FC } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  CheckCircle2,
  Eye,
  Globe,
  MessageCircle,
} from 'lucide-react';
import { trackEngagementEvent } from '../../integrations/analytics';
import { buildConsultantWhatsAppLink } from '../../integrations/whatsapp';
import type {
  AvailabilityStatus,
  ConsultantProfile,
  ServiceId,
  ServiceItem,
} from '../../types/consultation';
import { MediaImage } from './MediaImage';
import { CALM_EASE } from './MotionPrimitives';

interface ConsultantCardProps {
  consultant: ConsultantProfile;
  services: ServiceItem[];
  activeServiceId?: ServiceId;
  onViewProfile: (consultant: ConsultantProfile) => void;
}

const AVAILABILITY_LABEL: Record<AvailabilityStatus, string> = {
  available: 'Accepting enquiries',
  'by-appointment': 'By Appointment',
  unavailable: 'Currently Unavailable',
};

const AVAILABILITY_STYLE: Record<AvailabilityStatus, string> = {
  available: 'bg-[#E8EDDF] text-[#234936] border-[#556B2F]/25',
  'by-appointment': 'bg-[#FAF9F4] text-[#556B2F] border-[#E2E5D9]',
  unavailable: 'bg-[#F5F5F4] text-[#4A5950] border-[#E2E5D9]',
};

export const ConsultantCard: FC<ConsultantCardProps> = ({
  consultant,
  services,
  activeServiceId,
  onViewProfile,
}) => {
  const shouldReduceMotion = useReducedMotion();

  const primaryService =
    services.find((s) => s.id === activeServiceId && consultant.serviceIds.includes(s.id)) ??
    services.find((s) => consultant.serviceIds.includes(s.id));

  const whatsapp = buildConsultantWhatsAppLink(consultant, primaryService);

  const getServiceTitle = (id: ServiceId): string =>
    services.find((service) => service.id === id)?.title ?? id;

  return (
    <motion.article
      whileHover={shouldReduceMotion ? undefined : { y: -3 }}
      transition={{ duration: 0.22, ease: CALM_EASE }}
      className="flex h-full flex-col justify-between rounded-3xl border border-[#DFE3D5] bg-gradient-to-b from-[#FFFFFF] to-[#FAF9F4] p-6 shadow-[0_14px_32px_-20px_rgba(35,73,54,0.16)] transition-all duration-200 hover:border-[#556B2F]/55 sm:p-7"
    >
      <div>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-[#E2E5D9] bg-[#E8EDDF]/45 text-[#556B2F]">
            <MediaImage url={consultant.photoUrl} revision={consultant.photoRevision} alt={consultant.fullName} person className="h-full w-full" />
          </div>

          <div className="min-w-0 flex-1">
            <span
              className={`inline-flex items-center rounded-full border px-3 py-0.5 text-xs font-medium ${AVAILABILITY_STYLE[consultant.availabilityStatus]}`}
            >
              {AVAILABILITY_LABEL[consultant.availabilityStatus]}
            </span>
            <h3 className="mt-2 text-xl font-semibold text-[#234936]">
              {consultant.fullName}
            </h3>
            <p className="mt-0.5 text-sm font-medium text-[#556B2F]">
              {consultant.specialization}
            </p>
          </div>
        </div>

        <p className="mt-4 text-[15px] leading-relaxed text-[#4A5950]">
          {consultant.bio}
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          {consultant.serviceIds.map((serviceId) => (
            <span
              key={serviceId}
              className="rounded-full border border-[#E2E5D9] bg-[#FFFFFF] px-3 py-1 text-xs font-medium text-[#234936]"
            >
              {getServiceTitle(serviceId)}
            </span>
          ))}
        </div>

        <div className="mt-4 text-sm text-[#234936] font-semibold">
          {consultant.feeInr != null
            ? <span>{new Intl.NumberFormat('en-IN', {style:'currency',currency:'INR',maximumFractionDigits:0}).format(consultant.feeInr)} per session</span>
            : <span>Contact for consultation fee</span>}
          {consultant.durationMinutes != null && <span> · {consultant.durationMinutes} min</span>}
        </div>
        <p className="mt-1 text-xs text-[#4A5950]">Confirm fee and timing with Thaniye before payment.</p>
        <div className="mt-4 space-y-1.5 text-xs text-[#4A5950]">
          {consultant.languages.length > 0 && (
            <p className="flex items-center gap-2">
              <Globe
                className="h-3.5 w-3.5 shrink-0 text-[#556B2F]"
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
              <p className="flex items-center gap-2">
                <CheckCircle2
                  className="h-3.5 w-3.5 shrink-0 text-[#556B2F]"
                  aria-hidden="true"
                />
                <span>{consultant.qualifications.join(' · ')}</span>
              </p>
            )}
        </div>
      </div>

      <div className="mt-6 border-t border-[#E2E5D9] pt-5">
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            onClick={() => {
              trackEngagementEvent({
                eventType: 'consultant_viewed',
                serviceId: primaryService?.id,
                consultantId: consultant.id,
              });
              onViewProfile(consultant);
            }}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full border border-[#234936]/25 bg-[#FFFFFF] px-4 py-2.5 text-sm font-semibold text-[#234936] transition-colors hover:border-[#234936] hover:bg-[#E8EDDF]/50 cursor-pointer"
          >
            <Eye className="h-4 w-4 text-[#556B2F]" aria-hidden="true" />
            <span>View Profile</span>
          </button>

          {whatsapp.isReady && whatsapp.deepLinkUrl && (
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
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full bg-[#556B2F] px-4 py-2.5 text-sm font-semibold text-[#FFFFFF] transition-colors hover:bg-[#234936]"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              <span>{whatsapp.buttonLabel}</span>
            </a>
          )}
        </div>

        {whatsapp.fallbackNote && (
          <p className="mt-2.5 text-center text-xs text-[#4A5950]">
            {whatsapp.fallbackNote}
          </p>
        )}
      </div>
    </motion.article>
  );
};
