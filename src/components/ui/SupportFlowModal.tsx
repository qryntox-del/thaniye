import { useEffect, useRef, useState, type FC } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, ArrowRight, ChevronRight, MessageCircle, UsersRound, X } from 'lucide-react';
import { filterActiveConsultants } from '../../integrations/adminAdapter';
import { trackEngagementEvent } from '../../integrations/analytics';
import { buildConsultantWhatsAppLink, buildServiceWhatsAppLink } from '../../integrations/whatsapp';
import type { AvailabilityStatus, ConsultantProfile, ServiceId, ServiceItem } from '../../types/consultation';
import { CALM_EASE } from './MotionPrimitives';
import { MediaImage } from './MediaImage';
import { ServiceIcon } from './ServiceIcon';
import '../../support-flow.css';

interface SupportFlowModalProps {
  isOpen: boolean;
  initialServiceId: ServiceId | null;
  services: ServiceItem[];
  consultants: ConsultantProfile[];
  onClose: () => void;
  onViewProfile: (consultant: ConsultantProfile) => void;
}

const availabilityLabels: Record<AvailabilityStatus, string> = {
  available: 'Accepting enquiries',
  'by-appointment': 'By appointment',
  unavailable: 'Currently unavailable',
};

const formatFee = (fee: number) => new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
}).format(fee);

function SupportConsultantRow({ consultant, service, onViewProfile }: {
  consultant: ConsultantProfile;
  service: ServiceItem;
  onViewProfile: (consultant: ConsultantProfile) => void;
}) {
  const whatsapp = buildConsultantWhatsAppLink(consultant, service);
  const hasFee = consultant.feeInr != null;
  return (
    <li className="tsf-consultant">
      <div className="tsf-consultant-identity">
        <MediaImage url={consultant.photoUrl} revision={consultant.photoRevision}
          alt={consultant.fullName} person className="tsf-avatar" />
        <div className="tsf-person">
          <h3>{consultant.fullName}</h3>
          <p className="tsf-specialisation">{consultant.specialization}</p>
          <p className="tsf-availability" data-status={consultant.availabilityStatus}>
            <span aria-hidden="true" />{availabilityLabels[consultant.availabilityStatus]}
          </p>
          <p className="tsf-fee">
            {hasFee ? formatFee(consultant.feeInr!) + ' / session' : 'Fee on enquiry'}
            {consultant.durationMinutes != null && ' · ' + consultant.durationMinutes + ' min'}
          </p>
        </div>
      </div>
      <div className="tsf-actions">
        {whatsapp.isReady && whatsapp.deepLinkUrl && (
          <a href={whatsapp.deepLinkUrl} target="_blank" rel="noopener noreferrer"
            className="tsf-connect"
            aria-label={whatsapp.buttonLabel + ' for ' + consultant.fullName}
            onClick={() => trackEngagementEvent({
              eventType: 'whatsapp_link_click', serviceId: service.id,
              consultantId: consultant.id, destinationType: whatsapp.destinationType,
            })}>
            <MessageCircle size={17} aria-hidden="true" />
            {whatsapp.mode === 'official_fallback' ? 'Connect via Thaniye' : 'Connect on WhatsApp'}
          </a>
        )}
        <button type="button" className="tsf-profile-link"
          aria-label={'View profile of ' + consultant.fullName}
          onClick={() => {
            trackEngagementEvent({ eventType: 'consultant_viewed', serviceId: service.id, consultantId: consultant.id });
            onViewProfile(consultant);
          }}>
          View profile <ArrowRight size={14} aria-hidden="true" />
        </button>
      </div>
    </li>
  );
}

export const SupportFlowModal: FC<SupportFlowModalProps> = ({
  isOpen, initialServiceId, services, consultants, onClose, onViewProfile,
}) => {
  const reduced = useReducedMotion();
  const [selectedServiceId, setSelectedServiceId] = useState<ServiceId | null>(initialServiceId);
  const dialogRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const closeRef = useRef(onClose);
  const profileTransition = useRef(false);

  useEffect(() => { closeRef.current = onClose; }, [onClose]);
  useEffect(() => {
    if (isOpen) setSelectedServiceId(initialServiceId);
  }, [isOpen, initialServiceId]);

  const activeService = selectedServiceId
    ? services.find(item => item.id === selectedServiceId) ?? null
    : null;
  const matchingConsultants = activeService
    ? filterActiveConsultants(consultants, activeService.id)
    : [];
  const serviceWhatsApp = activeService ? buildServiceWhatsAppLink(activeService) : null;

  useEffect(() => {
    if (!isOpen) return;
    profileTransition.current = false;
    const previouslyFocused = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const frame = requestAnimationFrame(() => titleRef.current?.focus({ preventScroll: true }));
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeRef.current();
      }
      if (event.key !== 'Tab') return;
      const dialog = dialogRef.current;
      if (!dialog) return;
      const controls = Array.from(dialog.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], input:not([disabled]), [tabindex="0"]',
      )).filter(el => el.getClientRects().length > 0);
      if (controls.length === 0) {
        event.preventDefault();
        titleRef.current?.focus();
        return;
      }
      const first = controls[0];
      const last = controls[controls.length - 1];
      const current = document.activeElement;
      if (!controls.includes(current as HTMLElement) || (event.shiftKey && current === first) || (!event.shiftKey && current === last)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
      if (!profileTransition.current && previouslyFocused instanceof HTMLElement && previouslyFocused.isConnected) {
        previouslyFocused.focus({ preventScroll: true });
      }
    };
  }, [isOpen]);

  const chooseService = (id: ServiceId | null) => {
    if (id) trackEngagementEvent({ eventType: 'service_selected', serviceId: id });
    setSelectedServiceId(id);
    if (bodyRef.current) bodyRef.current.scrollTop = 0;
    titleRef.current?.focus({ preventScroll: true });
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div className="tsf-overlay"
          initial={reduced ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          transition={{ duration: reduced ? 0 : 0.2 }} onClick={onClose}>
          <motion.div ref={dialogRef} className="tsf-sheet" role="dialog" aria-modal="true"
            aria-labelledby="support-flow-modal-title"
            initial={reduced ? false : { opacity: 0, y: 16, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 10, scale: 0.985 }}
            transition={{ duration: reduced ? 0 : 0.26, ease: CALM_EASE }}
            onClick={event => event.stopPropagation()}>
            <header className="tsf-header">
              <div className="tsf-heading">
                {activeService && (
                  <button type="button" className="tsf-back" onClick={() => chooseService(null)}>
                    <ArrowLeft size={16} aria-hidden="true" /> All services
                  </button>
                )}
                <h2 ref={titleRef} id="support-flow-modal-title" tabIndex={-1}>
                  {activeService ? activeService.title : 'How can we support you?'}
                </h2>
                <p>{activeService ? 'Choose a consultant to connect with.' : 'Choose the support that feels right for you.'}</p>
              </div>
              <button type="button" className="tsf-close" onClick={onClose} aria-label="Close support selection dialog">
                <X size={22} strokeWidth={1.8} aria-hidden="true" />
              </button>
            </header>
            <div className="tsf-body" ref={bodyRef}>
              {!activeService ? (
                <motion.ul key="services" className="tsf-list tsf-service-list"
                  initial={reduced ? false : { opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: reduced ? 0 : 0.18 }}>
                  {services.map(service => (
                    <li key={service.id}>
                      <button type="button" className="tsf-service" onClick={() => chooseService(service.id)}>
                        <span className="tsf-service-icon"><ServiceIcon name={service.iconName} className="tsf-service-svg" /></span>
                        <span className="tsf-service-copy"><strong>{service.title}</strong><span>{service.shortTag}</span></span>
                        <ChevronRight size={20} strokeWidth={1.7} className="tsf-chevron" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                  {!services.length && <li className="tsf-empty">Services are currently unavailable.</li>}
                </motion.ul>
              ) : (
                <motion.div key={activeService.id} initial={reduced ? false : { opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }} transition={{ duration: reduced ? 0 : 0.18 }}>
                  {matchingConsultants.length ? (
                    <ul className="tsf-list" aria-label="Consultants">
                      {matchingConsultants.map(consultant => (
                        <SupportConsultantRow key={consultant.id} consultant={consultant}
                          service={activeService} onViewProfile={profile => {
                            profileTransition.current = true;
                            onClose();
                            onViewProfile(profile);
                            requestAnimationFrame(() => {
                              document.querySelector<HTMLElement>('[aria-label="Close consultant profile"]')?.focus({ preventScroll: true });
                            });
                          }} />
                      ))}
                    </ul>
                  ) : (
                    <div className="tsf-empty">
                      <UsersRound size={30} strokeWidth={1.6} aria-hidden="true" />
                      <h3>Let's find the right support.</h3>
                      <p>No consultant profiles are currently listed for this service. Contact our team to ask about availability.</p>
                      {serviceWhatsApp?.isReady && serviceWhatsApp.deepLinkUrl && (
                        <a href={serviceWhatsApp.deepLinkUrl} target="_blank" rel="noopener noreferrer" className="tsf-connect"
                          onClick={() => trackEngagementEvent({
                            eventType: 'whatsapp_link_click', serviceId: activeService.id,
                            destinationType: serviceWhatsApp.destinationType,
                          })}>
                          <MessageCircle size={17} aria-hidden="true" /> Connect on WhatsApp
                        </a>
                      )}
                    </div>
                  )}
                </motion.div>
              )}
            </div>
            <footer className="tsf-footer">
              {activeService ? (
                <>
                  {matchingConsultants.length > 0 && <p>Confirm your fee and timing with Thaniye before payment.</p>}
                  {serviceWhatsApp?.isReady && <p>Thaniye support · {serviceWhatsApp.displayNumber}</p>}
                  {activeService.scopeNote && <p className="tsf-scope">{activeService.scopeNote}</p>}
                </>
              ) : <p>Online consultations. No registration needed to enquire.</p>}
            </footer>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
