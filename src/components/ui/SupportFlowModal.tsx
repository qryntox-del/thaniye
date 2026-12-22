import { useEffect, useRef, useState, type FC } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, MessageCircle, UsersRound, X } from 'lucide-react';
import { filterActiveConsultants } from '../../integrations/adminAdapter';
import { trackEngagementEvent } from '../../integrations/analytics';
import { buildServiceWhatsAppLink } from '../../integrations/whatsapp';
import type { AvailabilityStatus, ConsultantProfile, ServiceId, ServiceItem } from '../../types/consultation';
import { CALM_EASE } from './MotionPrimitives';
import { MediaImage } from './MediaImage';
import '../../support-flow.css';

interface SupportFlowModalProps {
  isOpen: boolean;
  initialServiceId: ServiceId | null;
  services: ServiceItem[];
  consultants: ConsultantProfile[];
  directoryStatus?: 'loading'|'ready'|'unavailable';
  onServiceChange?: (id:ServiceId|null)=>void;
  onClose: () => void;
  onViewProfile: (consultant: ConsultantProfile,serviceId:ServiceId) => void;
  onRequestTeam:(serviceId:ServiceId)=>void;
  onSelectConsultant:(consultant:ConsultantProfile,serviceId:ServiceId)=>void;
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

function SupportConsultantRow({ consultant, service, onViewProfile,onSelect }: {
  consultant: ConsultantProfile;
  service: ServiceItem;
  onViewProfile: (consultant: ConsultantProfile) => void;
  onSelect:(consultant:ConsultantProfile)=>void;
}) {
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
        <button type="button" className="tsf-connect" onClick={()=>onSelect(consultant)}>Select consultant</button>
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
  isOpen, initialServiceId, services, consultants, directoryStatus='ready', onServiceChange, onClose, onViewProfile,onRequestTeam,onSelectConsultant,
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
    : filterActiveConsultants(consultants);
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
        'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), [tabindex="0"]',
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
    onServiceChange?.(id);
    if (bodyRef.current) bodyRef.current.scrollTop = 0;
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
                <h2 ref={titleRef} id="support-flow-modal-title" tabIndex={-1}>
                  Choose your consultant
                </h2>
                <p>View a profile or select your preferred consultant.</p>
              </div>
              <button type="button" className="tsf-close" onClick={onClose} aria-label="Close support selection dialog">
                <X size={22} strokeWidth={1.8} aria-hidden="true" />
              </button>
            </header>
            <div className="tsf-body" ref={bodyRef}>
              <label className="tsf-filter-label">Service
                <select value={selectedServiceId??''} onChange={event=>chooseService((event.target.value||null) as ServiceId|null)}>
                  <option value="">All services</option>
                  {services.map(service=><option key={service.id} value={service.id}>{service.title}</option>)}
                </select>
              </label>
              {directoryStatus==='loading' ? (<p className="tsf-empty" role="status">Loading consultant profiles…</p>) : matchingConsultants.length ? (
                <ul className="tsf-list" aria-label="Consultants">
                  {matchingConsultants.map(consultant=>{
                    const service=activeService??services.find(s=>consultant.serviceIds.includes(s.id));
                    if(!service)return null;
                    return <SupportConsultantRow key={consultant.id} consultant={consultant} service={service}
                      onSelect={profile=>{profileTransition.current=true;onClose();onSelectConsultant(profile,service.id);}}
                      onViewProfile={profile=>{
                        profileTransition.current=true;onClose();onViewProfile(profile,service.id);
                        requestAnimationFrame(()=>document.querySelector<HTMLElement>('[aria-label="Close consultant profile"]')?.focus({preventScroll:true}));
                      }}/>;
                  })}
                </ul>
              ):(
                <div className="tsf-empty">
                  <UsersRound size={30} strokeWidth={1.6} aria-hidden="true"/>
                  <h3>{directoryStatus==='unavailable'?'Consultant directory temporarily unavailable':'No consultants currently listed'}</h3>
                  <p>Choose a service to enquire with the Thaniye care team.</p>
                  {activeService&&serviceWhatsApp?.isReady&&<button type="button" className="tsf-connect" onClick={()=>{profileTransition.current=true;onRequestTeam(activeService.id);}}><MessageCircle size={17}/> Contact care team</button>}
                </div>
              )}
            </div>
            <footer className="tsf-footer">
              {activeService ? (
                <>
                  {matchingConsultants.length > 0 && <p>Confirm your fee and timing with Thaniye before payment.</p>}
                  {serviceWhatsApp?.isReady && <p>Thaniye support · {serviceWhatsApp.displayNumber}</p>}
                  {activeService.scopeNote && <p className="tsf-scope">{activeService.scopeNote}</p>}
                </>
              ) : <p>Online consultations. Choose the service you need.</p>}
            </footer>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
