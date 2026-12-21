import { PremiumMotion } from './components/ui/PremiumMotion';
import { AppNavigation } from './components/layout/AppNavigation';
import { InstallThaniye } from './components/ui/InstallThaniye';
import './app-experience.css';
import { HomeDiscovery } from './components/sections/HomeDiscovery';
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
  const [path,setPath] = useState(() => window.location.pathname.replace(/\/+$/, '') || '/');
  useEffect(() => { const sync=()=>setPath(window.location.pathname.replace(/\/+$/, '') || '/'); window.addEventListener('popstate',sync); return ()=>window.removeEventListener('popstate',sync); },[]);
  const navigate=(next:string)=>{if(path!==next){window.history.pushState(null,'',next);setPath(next);window.scrollTo(0,0);}};
  const { services, consultants, status: directoryStatus } = usePublicDirectory();
  const testimonials = consultationPlatform.getApprovedTestimonials();
  const {content,gallery,loading:galleryLoading} = usePublicSite(!['/services','/consultants'].includes(path));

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

        <PremiumMotion path={path} />
        <main id="main-content" className="thaniye-page-motion">
          {path === '/services' ? (
            <>
              <div className="mx-auto max-w-7xl px-6 pb-4 pt-16 text-center">
                <h1 className="font-serif text-4xl md:text-6xl">
                  Our Exclusive Services
                </h1>
              </div>

              <ServicesSection
                services={services}
                onFindConsultant={(serviceId) => openSupportFlow(serviceId)}
              />
            </>
          ) : path === '/consultants' ? (
            <>
          <ConsultantsSection
            consultants={consultants}
            directoryStatus={directoryStatus}
            services={services}
            selectedServiceFilter={selectedServiceFilter}
            onChangeServiceFilter={setSelectedServiceFilter}
            onViewProfile={(consultant) => setActiveProfileId(consultant.id)}
          />

            </>
          ) : (
            <>
          <HeroSection summary={content.heroText} onConnectClick={() => openSupportFlow(null)} />

          <AboutSection content={content} />
          <HomeDiscovery services={services} consultants={consultants} onViewProfile={c => setActiveProfileId(c.id)} />
          <HowItWorksSection />
          <AppointmentSection onOpenSupport={() => openSupportFlow(null)} />
          <GallerySection records={gallery} loading={galleryLoading} />
          <FaqSection />

          <TestimonialsSection testimonials={testimonials} />

          <CtaSection onOpenSupport={() => openSupportFlow(null)} />
        
            </>
          )}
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
          onViewProfile={(consultant) => { setSupportModalOpen(false); setActiveProfileId(consultant.id); }}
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

        <InstallThaniye />
        <FloatingWhatsAppButton />
        <AppNavigation path={path} onNavigate={navigate} onSupport={()=>openSupportFlow(null)} />
      </div>
    </MotionConfig>
  );
}

export default App;
