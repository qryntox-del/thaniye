import type { FC } from 'react';
import type { DirectoryStatus } from '../../integrations/usePublicDirectory';
import { MessageCircle, UsersRound } from 'lucide-react';
import { filterActiveConsultants } from '../../integrations/adminAdapter';
import { trackEngagementEvent } from '../../integrations/analytics';
import {
  buildGeneralWhatsAppLink,
  buildServiceWhatsAppLink,
} from '../../integrations/whatsapp';
import type {
  ConsultantProfile,
  ServiceId,
  ServiceItem,
} from '../../types/consultation';
import { ConsultantCard } from '../ui/ConsultantCard';
import { Reveal, StaggerContainer, StaggerItem } from '../ui/MotionPrimitives';

interface ConsultantsSectionProps {
  consultants: ConsultantProfile[];
  directoryStatus: DirectoryStatus;
  services: ServiceItem[];
  selectedServiceFilter: ServiceId | 'all';
  onChangeServiceFilter: (filter: ServiceId | 'all') => void;
  onViewProfile: (consultant: ConsultantProfile) => void;
}

export const ConsultantsSection: FC<ConsultantsSectionProps> = ({
  consultants,
  directoryStatus,
  services,
  selectedServiceFilter,
  onChangeServiceFilter,
  onViewProfile,
}) => {
  const filteredConsultants = filterActiveConsultants(
    consultants,
    selectedServiceFilter === 'all' ? undefined : selectedServiceFilter,
  );

  const selectedService =
    selectedServiceFilter === 'all'
      ? null
      : services.find((s) => s.id === selectedServiceFilter) ?? null;

  const emptyStateWhatsApp = selectedService
    ? buildServiceWhatsAppLink(selectedService)
    : buildGeneralWhatsAppLink('official_business_general');

  return (
    <section
      id="consultants"
      className="border-y border-[#D4D8C8] bg-[#FFFFFF] py-20 sm:py-24 lg:py-28"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-8 lg:px-10">
        <Reveal>
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#657342]">
              Consultants
            </p>
            <h2 className="font-display mt-3 text-4xl font-semibold tracking-tight text-[#263326] sm:text-5xl">
              Find the right person to talk with
            </h2>
            <p className="mt-4 text-base leading-relaxed text-[#46513E] sm:text-[17px]">
              Filter by area of support to connect directly with a consultant
              or reach our Thaniye care team on WhatsApp.
            </p>
          </div>
        </Reveal>

        <div
          role="group"
          aria-label="Filter consultants by service"
          className="mt-9 flex flex-wrap items-center justify-center gap-2.5"
        >
          <button
            type="button"
            aria-pressed={selectedServiceFilter === 'all'}
            onClick={() => onChangeServiceFilter('all')}
            className={`min-h-[42px] rounded-full border px-4 py-2 text-sm font-medium transition-colors cursor-pointer ${
              selectedServiceFilter === 'all'
                ? 'border-[#657342] bg-[#657342] text-[#FFFFFF]'
                : 'border-[#D4D8C8] bg-[#F7F5EE] text-[#263326] hover:border-[#657342]/50 hover:bg-[#E8EBDD]/50'
            }`}
          >
            All Services
          </button>

          {services.map((service) => {
            const isSelected = selectedServiceFilter === service.id;
            return (
              <button
                key={service.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onChangeServiceFilter(service.id)}
                className={`min-h-[42px] rounded-full border px-4 py-2 text-sm font-medium transition-colors cursor-pointer ${
                  isSelected
                    ? 'border-[#657342] bg-[#657342] text-[#FFFFFF]'
                    : 'border-[#D4D8C8] bg-[#F7F5EE] text-[#263326] hover:border-[#657342]/50 hover:bg-[#E8EBDD]/50'
                }`}
              >
                {service.title}
              </button>
            );
          })}
        </div>

        {directoryStatus === 'loading' && <p className="mt-8 text-center text-sm text-[#46513E]" role="status">Checking available consultant profiles…</p>}
        {directoryStatus !== 'loading' && (filteredConsultants.length > 0 ? (
          <StaggerContainer className="mt-12 grid gap-6 md:grid-cols-2">
            {filteredConsultants.map((consultant) => (
              <StaggerItem key={consultant.id}>
                <ConsultantCard
                  consultant={consultant}
                  services={services}
                  activeServiceId={
                    selectedServiceFilter === 'all'
                      ? undefined
                      : selectedServiceFilter
                  }
                  onViewProfile={onViewProfile}
                />
              </StaggerItem>
            ))}
          </StaggerContainer>
        ) : (
          <Reveal className="mt-12">
            <div className="mx-auto max-w-2xl rounded-3xl border border-[#D4D8C8] bg-gradient-to-b from-[#F7F5EE] to-[#FFFFFF] p-8 text-center shadow-[0_14px_32px_-22px_rgba(35,73,54,0.14)] sm:p-10">
              <span className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E8EBDD] text-[#657342]">
                <UsersRound className="h-6 w-6" aria-hidden="true" />
              </span>
              <h3 className="font-display mt-5 text-3xl font-semibold text-[#263326]">
                {selectedService
                  ? `Connect for ${selectedService.title}`
                  : 'Connect with Thaniye Support'}
              </h3>
              <p className="mt-3 text-base leading-relaxed text-[#46513E]">
                {directoryStatus === 'unavailable'
                  ? 'The consultant directory is temporarily unavailable. Please contact our official Thaniye support team on WhatsApp.'
                  : 'No consultant profiles are currently listed for this selection. Message our Thaniye team for help finding the right professional.'}
              </p>

              <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                {emptyStateWhatsApp.isReady &&
                  emptyStateWhatsApp.deepLinkUrl && (
                    <a
                      href={emptyStateWhatsApp.deepLinkUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => {
                        trackEngagementEvent({
                          eventType: 'whatsapp_link_click',
                          serviceId: selectedService?.id,
                          destinationType: emptyStateWhatsApp.destinationType,
                        });
                      }}
                      className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full bg-[#657342] px-6 py-2.5 text-sm font-semibold text-[#FFFFFF] transition-colors hover:bg-[#263326]"
                    >
                      <MessageCircle className="h-4 w-4" aria-hidden="true" />
                      <span>
                        {selectedService
                          ? `WhatsApp for ${selectedService.title}`
                          : 'Connect via Thaniye WhatsApp'}
                      </span>
                    </a>
                  )}

                {selectedServiceFilter !== 'all' && (
                  <button
                    type="button"
                    onClick={() => onChangeServiceFilter('all')}
                    className="inline-flex min-h-[46px] items-center justify-center rounded-full border border-[#263326]/25 bg-[#FFFFFF] px-6 py-2.5 text-sm font-semibold text-[#263326] transition-colors hover:border-[#263326] cursor-pointer"
                  >
                    Show All Services
                  </button>
                )}
              </div>

              <p className="mt-4 text-xs text-[#46513E]">
                Official Thaniye WhatsApp: {emptyStateWhatsApp.displayNumber}
              </p>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
};
