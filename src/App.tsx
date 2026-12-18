import { useEffect, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { Footer } from './components/layout/Footer';
import { Navbar } from './components/layout/Navbar';
import { AboutSection } from './components/sections/AboutSection';
import { ConsultantsSection } from './components/sections/ConsultantsSection';
import { AppointmentSection, FaqSection, HowItWorksSection } from './components/sections/ClientInformationSections';
import { CtaSection } from './components/sections/CtaSection';
import { HeroSection } from './components/sections/HeroSection';
import { ServicesSection } from './components/sections/ServicesSection';
import { TestimonialsSection } from './components/sections/TestimonialsSection';
import { ConsultantProfileModal } from './components/ui/ConsultantProfileModal';
import { FloatingWhatsAppButton } from './components/ui/FloatingWhatsAppButton';
import {
  LegalPlaceholderModal,
  type LegalDocumentKey,
} from './components/ui/LegalPlaceholderModal';
import { SupportFlowModal } from './components/ui/SupportFlowModal';
import { consultationPlatform } from './integrations/adminAdapter';
import { trackEngagementEvent } from './integrations/analytics';
import type { ServiceId } from './types/consultation';
import { GallerySection } from './components/sections/GallerySection';
import { usePublicSite } from './integrations/usePublicSite';
import { useOfficialContact } from './integrations/useOfficialContact';
import { usePublicDirectory } from './integrations/usePublicDirectory';

export function App() {
  useOfficialContact();
  const { services, consultants, status: directoryStatus } = usePublicDirectory();
  const testimonials = consultationPlatform.getApprovedTestimonials();
  const {content,gallery,loading:galleryLoading} = usePublicSite();

  const [selectedServiceFilter, setSelectedServiceFilter] = useState<
    ServiceId | 'all'
  >('all');
  const [supportModalOpen, setSupportModalOpen] = useState(false);
  const [supportInitialServiceId, setSupportInitialServiceId] =
    useState<ServiceId | null>(null);

  const [activeProfileId, setActiveProfileId] = useState<string | null>(null);
  const activeProfile = consultants.find(consultant => consultant.id === activeProfileId) ?? null;
  useEffect(() => {
    if (activeProfileId && !activeProfile) setActiveProfileId(null);
  }, [activeProfileId, activeProfile]);
  useEffect(() => {
    window.dispatchEvent(new CustomEvent('thaniye:directory-updated', { detail: { services, consultants } }));
  }, [services, consultants]);
  useEffect(() => {
    const openProfile = (event: Event) => {
      const id = (event as CustomEvent<string>).detail;
      if (consultants.some(consultant => consultant.id === id)) {
        setSelectedServiceFilter('all');
        setSupportModalOpen(false);
        setActiveProfileId(id);
      }
    };
    window.addEventListener('thaniye:open-consultant-profile', openProfile);
    return () => window.removeEventListener('thaniye:open-consultant-profile', openProfile);
  }, [consultants]);
  const [activeLegalDoc, setActiveLegalDoc] =
    useState<LegalDocumentKey | null>(null);

  const openSupportFlow = (serviceId: ServiceId | null = null) => {
    if (serviceId) {
      setSelectedServiceFilter(serviceId);
      trackEngagementEvent({
        eventType: 'service_selected',
        serviceId,
      });
    }
    setSupportInitialServiceId(serviceId);
    setSupportModalOpen(true);
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen overflow-x-clip odyssey-shell bg-[#F7F5EE] text-[#263326]">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-[#234936] focus:px-4 focus:py-2 focus:text-xs focus:font-medium focus:text-[#FAF9F4]"
        >
          Skip to main content
        </a>

        <Navbar onOpenSupport={() => openSupportFlow(null)} />

        <main id="main-content">
          <HeroSection summary={content.heroText} onConnectClick={() => openSupportFlow(null)} />

          <ServicesSection
            services={services}
            onFindConsultant={(serviceId) => openSupportFlow(serviceId)}
          />

          <AboutSection content={content} />

          <ConsultantsSection
            consultants={consultants}
            directoryStatus={directoryStatus}
            services={services}
            selectedServiceFilter={selectedServiceFilter}
            onChangeServiceFilter={setSelectedServiceFilter}
            onViewProfile={(consultant) => setActiveProfileId(consultant.id)}
          />

          <HowItWorksSection />
          <AppointmentSection onOpenSupport={() => openSupportFlow(null)} />
          <GallerySection records={gallery} loading={galleryLoading} />
          <FaqSection />

          <TestimonialsSection testimonials={testimonials} />

          <CtaSection onOpenSupport={() => openSupportFlow(null)} />
        </main>

        <Footer
          services={services}
          onFindConsultant={(serviceId) => openSupportFlow(serviceId)}
          onOpenSupport={() => openSupportFlow(null)}
          onOpenLegal={(docKey) => setActiveLegalDoc(docKey)}
        />

        <SupportFlowModal
          isOpen={supportModalOpen}
          initialServiceId={supportInitialServiceId}
          services={services}
          consultants={consultants}
          onClose={() => setSupportModalOpen(false)}
          onViewProfile={(consultant) => setActiveProfileId(consultant.id)}
        />

        <ConsultantProfileModal
          consultant={activeProfile}
          services={services}
          activeServiceId={
            selectedServiceFilter === 'all' ? undefined : selectedServiceFilter
          }
          onClose={() => setActiveProfileId(null)}
        />

        <LegalPlaceholderModal
          docKey={activeLegalDoc}
          onClose={() => setActiveLegalDoc(null)}
        />

        <FloatingWhatsAppButton />
      </div>
    </MotionConfig>
  );
}

export default App;
