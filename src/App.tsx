import { PremiumMotion } from './components/ui/PremiumMotion';
import { AppNavigation } from './components/layout/AppNavigation';
import { InstallThaniye } from './components/ui/InstallThaniye';
import './app-experience.css';
import { HomeDiscovery } from './components/sections/HomeDiscovery';
import { useRef, useEffect, useState } from 'react';
import { applyPageMetadata } from './integrations/seo';
import { MotionConfig } from 'framer-motion';
import { Footer } from './components/layout/Footer';
import { Navbar } from './components/layout/Navbar';
import { AboutSection } from './components/sections/AboutSection';
import { ConsultantsSection } from './components/sections/ConsultantsSection';
import { AppointmentSection, FaqSection, HowItWorksSection } from './components/sections/ClientInformationSections';
import { CtaSection } from './components/sections/CtaSection';
import { HeroSection } from './components/sections/HeroSection';
import { isHeroServiceId } from './components/sections/HeroServiceSelector';
import { ServicesSection } from './components/sections/ServicesSection';
import { TestimonialsSection } from './components/sections/TestimonialsSection';
import { ConsultantProfileModal } from './components/ui/ConsultantProfileModal';
import { SupportFlowModal } from './components/ui/SupportFlowModal';
import { FloatingWhatsAppButton } from './components/ui/FloatingWhatsAppButton';
import {
  LegalPlaceholderModal,
  type LegalDocumentKey,
} from './components/ui/LegalPlaceholderModal';
import { consultationPlatform } from './integrations/adminAdapter';
import { trackEngagementEvent } from './integrations/analytics';
import type { ConsultantProfile, ServiceId } from './types/consultation';
import { GallerySection } from './components/sections/GallerySection';
import { usePublicSite } from './integrations/usePublicSite';
import { useOfficialContact } from './integrations/useOfficialContact';
import { usePublicDirectory } from './integrations/usePublicDirectory';
import { useCustomerSession } from './customer/useCustomerSession';
import { accountNavigationState } from './customer/customerPresentation';
import { markReturningDevice, remembersDevice } from './customer/rememberDevice';
import { CustomerLoginModal } from './customer/CustomerLoginModal';
import { CustomerDialog } from './customer/CustomerDialog';
import { CustomerRequestModal } from './customer/CustomerRequestModal';
import { CustomerThankYou } from './customer/CustomerThankYou';
import { consumeWhatsAppHandoff, clearWhatsAppHandoff, playThankYouSound } from './customer/whatsappHandoff';
import './customer/customer.css';

type Intent = {kind:'dashboard'} |
  {kind:'request';serviceId:ServiceId;consultantId:string|null;returnTo:'consultants'|'profile';listServiceId:ServiceId|null;profileFromSupport:boolean};

// Only the three homepage choices opt into the focused service view.
function readHeroService(): ServiceId | null {
  if (window.location.pathname.replace(/\/+$/, '') !== '/services') return null;
  const id = new URLSearchParams(window.location.search).get('service');
  return isHeroServiceId(id) ? id : null;
}

export function App() {
  useOfficialContact();
  const [path,setPath] = useState(() => window.location.pathname.replace(/\/+$/, '') || '/');
  const [heroServiceId, setHeroServiceId] = useState<ServiceId | null>(readHeroService);
  useEffect(() => { applyPageMetadata(path); }, [path]);
  // The chosen focus area stays in memory; it is not placed in URLs, storage or analytics.
  const [heroTopic, setHeroTopic] = useState<string | null>(null);
  useEffect(() => {
    const sync = () => {
      setPath(window.location.pathname.replace(/\/+$/, '') || '/');
      setHeroServiceId(readHeroService());
      setHeroTopic(null);
    };
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);
  const navigate = (next: string) => {
    if (path !== next || (next === '/services' && heroServiceId)) {
      window.history.pushState(null, '', next);
      setPath(next);
      setHeroServiceId(null);
      setHeroTopic(null);
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    }
  };
  const openHeroService = (serviceId: ServiceId, topic: string | null) => {
    if (!isHeroServiceId(serviceId)) return;
    window.history.pushState(null, '', '/services?service=' + encodeURIComponent(serviceId));
    setHeroServiceId(serviceId);
    setHeroTopic(topic);
    setPath('/services');
    trackEngagementEvent({ eventType: 'service_selected', serviceId });
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  };
  const { services, consultants, status: directoryStatus } = usePublicDirectory();
  const testimonials = consultationPlatform.getApprovedTestimonials();
  const {content,gallery,loading:galleryLoading,galleryError,retryGallery} = usePublicSite(path === '/');

  const [selectedServiceFilter, setSelectedServiceFilter] = useState<
    ServiceId | 'all'
  >('all');

  const customer = useCustomerSession();
  const [loginOpen,setLoginOpen] = useState(false);
  const [accountMode,setAccountMode] = useState(false);
  const [allowNewRegistration,setAllowNewRegistration] = useState(false);
  const [pending,setPending] = useState<Intent|null>(null);
  const [supportOpen,setSupportOpen] = useState(false);
  const [supportServiceId,setSupportServiceId] = useState<ServiceId|null>(null);
  const [profileFromSupport,setProfileFromSupport] = useState(false);
  const [profileServiceId,setProfileServiceId] = useState<ServiceId|null>(null);
  const [request,setRequest] = useState<Extract<Intent,{kind:'request'}>|null>(null);
  const [thankYou,setThankYou]=useState<{uid:string;reference:string}|null>(null);
  const [activeProfileId, setActiveProfileId] = useState<string | null>(null);
  const profileUid=customer.profile?.uid;
  useEffect(()=>{if(profileUid)markReturningDevice();},[profileUid]);
  const previousProfileUid=useRef<string|undefined>(undefined);
  useEffect(()=>{
    if(previousProfileUid.current&&!profileUid){
      clearWhatsAppHandoff();
      setThankYou(null);setRequest(null);setSupportOpen(false);setActiveProfileId(null);
      setPending(null);setAccountMode(false);setLoginOpen(false);
    }
    previousProfileUid.current=profileUid;
  },[profileUid]);
  useEffect(()=>{
    if(!profileUid)return;
    let away=false;
    const returned=(initial=false)=>{
      if(document.hidden){away=true;return;}
      if(!initial&&!away)return;
      away=false;
      const handoff=consumeWhatsAppHandoff(profileUid);
      if(!handoff)return;
      // This confirms the already-saved request, not WhatsApp delivery.
      setPending(null);setRequest(null);setSupportOpen(false);setActiveProfileId(null);
      setLoginOpen(false);setAccountMode(false);
      setThankYou({uid:profileUid,reference:handoff.reference});
      playThankYouSound();
    };
    const leave=()=>{away=true;};
    const focus=()=>returned();
    const visibility=()=>{if(document.hidden)leave();else returned();};
    const pageShow=(event:PageTransitionEvent)=>returned(event.persisted);
    returned(true);
    window.addEventListener('blur',leave);window.addEventListener('focus',focus);
    window.addEventListener('pagehide',leave);window.addEventListener('pageshow',pageShow);
    document.addEventListener('visibilitychange',visibility);
    return()=>{window.removeEventListener('blur',leave);window.removeEventListener('focus',focus);window.removeEventListener('pagehide',leave);window.removeEventListener('pageshow',pageShow);document.removeEventListener('visibilitychange',visibility);};
  },[profileUid]);
  const activeProfile = consultants.find(consultant => consultant.id === activeProfileId) ?? null;
  useEffect(() => {
    if (activeProfileId && !activeProfile && directoryStatus === 'ready') {
      setActiveProfileId(null);
      if (profileFromSupport) setSupportOpen(true);
    }
  }, [activeProfileId, activeProfile, directoryStatus, profileFromSupport]);
  useEffect(() => {
    window.dispatchEvent(new CustomEvent('thaniye:directory-updated', { detail: { services, consultants } }));
  }, [services, consultants]);
  useEffect(() => {
    const openProfile = (event: Event) => {
      const id = (event as CustomEvent<string>).detail;
      if (consultants.some(consultant => consultant.id === id)) {
        setSelectedServiceFilter('all');
        setRequest(null);
        setSupportOpen(false);
        setProfileFromSupport(false);
        setProfileServiceId(null);
        setActiveProfileId(id);
      }
    };
    window.addEventListener('thaniye:open-consultant-profile', openProfile);
    return () => window.removeEventListener('thaniye:open-consultant-profile', openProfile);
  }, [consultants]);
  const [activeLegalDoc, setActiveLegalDoc] =
    useState<LegalDocumentKey | null>(null);

  const openPublicProfile=(consultant:ConsultantProfile,serviceId:ServiceId|null=null)=>{
    setSupportOpen(false);
    setRequest(null);
    setProfileFromSupport(false);
    setProfileServiceId(serviceId);
    setActiveProfileId(consultant.id);
  };

  const resumeIntent=(intent:Intent)=>{
    if(intent.kind==='dashboard'){
      setAccountMode(true);setLoginOpen(true);
    }else{
      setAccountMode(false);setLoginOpen(false);
      setRequest(intent);
    }
  };

  // A saved server-side profile is the only login gate. No page-local
  // "continued" flag: that flag was lost on every full page reload.
  const openIntent = (intent:Intent) => {
    setAllowNewRegistration(false);
    setThankYou(null);
    setActiveProfileId(null);
    setRequest(null);
    setSupportOpen(false);
    setAccountMode(false);
    setLoginOpen(false);
    if (customer.ready && customer.profile) {
      setPending(null);
      resumeIntent(intent);
      return;
    }
    setPending(intent);
    // Wait for Firebase's restored session before displaying a login form.
    if(customer.ready) setLoginOpen(true);
  };
  const openSupportFlow = (serviceId:ServiceId|null=null) => {
    const selected=serviceId??heroServiceId;
    if(selected) trackEngagementEvent({eventType:'service_selected',serviceId:selected});
    // Browsing services and published consultant profiles is public.
    // Account authentication is requested only for the dashboard or a request.
    setThankYou(null);
    setActiveProfileId(null);
    setRequest(null);
    setPending(null);
    setAccountMode(false);
    setLoginOpen(false);
    setAllowNewRegistration(false);
    setSupportServiceId(selected);
    setSupportOpen(true);
  };
  const openRegistration = (serviceId:ServiceId,consultant:ConsultantProfile|null,fromProfile=false) => {
    openIntent({
      kind:'request',serviceId,consultantId:consultant?.id??null,
      returnTo:fromProfile?'profile':'consultants',
      listServiceId:fromProfile&&!profileFromSupport?serviceId:supportServiceId,
      profileFromSupport:fromProfile&&profileFromSupport,
    });
  };
  const viewSupportProfile=(consultant:ConsultantProfile,serviceId:ServiceId)=>{
    setSupportOpen(false);
    setProfileFromSupport(true);
    setProfileServiceId(serviceId);
    setActiveProfileId(consultant.id);
  };
  const backToConsultants=()=>{
    setActiveProfileId(null);
    setRequest(null);
    setSupportOpen(true);
  };
  const backFromRequest=()=>{
    if(!request)return;
    setRequest(null);
    setSupportServiceId(request.listServiceId);
    if(request.returnTo==='profile'&&request.consultantId&&consultants.some(c=>c.id===request.consultantId&&c.isActive)){
      setProfileFromSupport(request.profileFromSupport);
      setProfileServiceId(request.serviceId);
      setActiveProfileId(request.consultantId);
    }else setSupportOpen(true);
  };
  useEffect(()=>{
    if(!customer.ready) return;
    if(customer.profile){
      if(pending){
        setPending(null);
        resumeIntent(pending);
      }else if(loginOpen&&!accountMode){
        // Newly completed login or a recovered session: close the entry form.
        setLoginOpen(false);
      }
    }else if(pending){
      setAccountMode(false);setLoginOpen(true);
    }
  },[customer.ready,customer.profile,pending,loginOpen,accountMode]);
  const closeLogin=()=>{
    if(pending?.kind==='request'){
      setSupportServiceId(pending.listServiceId);
      if(pending.returnTo==='profile'&&pending.consultantId&&consultants.some(c=>c.id===pending.consultantId&&c.isActive)){
        setProfileFromSupport(pending.profileFromSupport);
        setProfileServiceId(pending.serviceId);
        setActiveProfileId(pending.consultantId);
      }else setSupportOpen(true);
    }
    setLoginOpen(false);setPending(null);setAccountMode(false);setAllowNewRegistration(false);
  };
  const openDashboard=()=>openIntent({kind:'dashboard'});
  const customerFirstName=customer.ready?customer.profile?.name.trim().split(/\s+/)[0]??null:null;
  const account=accountNavigationState(customer.ready,customerFirstName,Boolean(customer.error),remembersDevice());

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen overflow-x-clip odyssey-shell bg-[#F7F5EE] text-[#263326]">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-[#234936] focus:px-4 focus:py-2 focus:text-xs focus:font-medium focus:text-[#FAF9F4]"
        >
          Skip to main content
        </a>

        <Navbar onOpenSupport={() => openSupportFlow(null)} account={account} onLogin={openDashboard} />

        <PremiumMotion path={path} />
        <main id="main-content" className="thaniye-page-motion">
          {path === '/services' ? (
            <>
              {!heroServiceId && (
                <div className="mx-auto max-w-7xl px-6 pb-4 pt-16 text-center">
                  <h1 className="font-serif text-4xl md:text-6xl">
                    Our Exclusive Services
                  </h1>
                </div>
              )}

              <ServicesSection
                services={heroServiceId ? services.filter(service => service.id === heroServiceId) : services}
                focused={Boolean(heroServiceId)}
                selectedTopic={heroTopic}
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
            onViewProfile={(consultant) => openPublicProfile(consultant, selectedServiceFilter==='all'?null:selectedServiceFilter)}
            onOpenSupport={openSupportFlow}
          />

            </>
          ) : path === '/' ? (
            <>
          <HeroSection summary={content.heroText} onConnectClick={() => openSupportFlow(null)} services={services} onSelectService={openHeroService} />

          <AboutSection content={content} />
          <HomeDiscovery services={services} consultants={consultants} onViewProfile={c => openPublicProfile(c)} />
          <HowItWorksSection />
          <AppointmentSection onOpenSupport={() => openSupportFlow(null)} />
          <GallerySection records={gallery} loading={galleryLoading} error={galleryError} onRetry={retryGallery} />
          <FaqSection />

          <TestimonialsSection testimonials={testimonials} />

          <CtaSection onOpenSupport={() => openSupportFlow(null)} />
        
            </>
          ) : (
            <section className="mx-auto max-w-3xl px-6 py-24 text-center">
              <h1 className="font-serif text-4xl">Page not found</h1>
              <p className="mt-4">This page is unavailable.</p>
              <a href="/" className="mt-6 inline-block underline">Return to Thaniye</a>
            </section>
          )}
</main>

        <Footer
          services={services}
          onFindConsultant={(serviceId) => openSupportFlow(serviceId)}
          onOpenSupport={() => openSupportFlow(null)}
          onOpenLegal={(docKey) => setActiveLegalDoc(docKey)}
        />

        <SupportFlowModal
          isOpen={supportOpen && !loginOpen}
          initialServiceId={supportServiceId}
          services={services}
          consultants={consultants}
          directoryStatus={directoryStatus}
          onServiceChange={setSupportServiceId}
          onClose={()=>setSupportOpen(false)}
          onViewProfile={viewSupportProfile}
          onRequestTeam={serviceId=>openRegistration(serviceId,null)}
          onSelectConsultant={(consultant,serviceId)=>openRegistration(serviceId,consultant)}
        />

        <ConsultantProfileModal
          consultant={activeProfile}
          services={services}
          activeServiceId={profileServiceId??undefined}
          onClose={() => setActiveProfileId(null)}
          onBack={profileFromSupport?backToConsultants:undefined}
          onRequestSupport={(consultant,serviceId)=>openRegistration(serviceId,consultant,true)}
        />

        <LegalPlaceholderModal
          docKey={activeLegalDoc}
          onClose={() => setActiveLegalDoc(null)}
        />

        <InstallThaniye />
        {pending && !customer.ready && !loginOpen && <CustomerDialog title="Checking your session" description="Restoring your Thaniye account…" onClose={closeLogin}><p className="tc-note" role="status">Please wait a moment.</p></CustomerDialog>}
        {loginOpen && customer.ready && !customer.profile && customer.error
          ? <CustomerDialog title="Could not restore your account" description="Your saved details could not be loaded. Please retry your connection." onClose={closeLogin}><p className="tc-note" role="alert">{customer.error}</p><button className="tc-primary" type="button" onClick={()=>location.reload()}>Retry session</button></CustomerDialog>
          : loginOpen && customer.ready && !customer.profile && remembersDevice() && !allowNewRegistration
          ? <CustomerDialog title="Saved sign-in unavailable" description="We could not find your previous account in this browser." onClose={closeLogin}>
              <p className="tc-note">Open Thaniye in the same regular browser and browser profile you originally used. Do not clear website data. If the account is still unavailable, contact the Thaniye care team.</p>
              <button className="tc-primary" type="button" onClick={()=>location.reload()}>Retry session</button>
              {!customer.user&&<><p className="tc-note">A new registration creates a separate account and does not recover your previous Care ID or history.</p><button className="tc-secondary" type="button" onClick={()=>setAllowNewRegistration(true)}>Start a new registration</button></>}
            </CustomerDialog>
          : loginOpen && <CustomerLoginModal key={accountMode?'dashboard':'login'} profile={customer.profile} dashboard={accountMode} sessionError={customer.error} onClose={closeLogin}
          onComplete={customer.accept} onLogout={async()=>{await customer.logout();clearWhatsAppHandoff();setThankYou(null);setSupportOpen(false);setRequest(null);setActiveProfileId(null);setPending(null);setAccountMode(false);setLoginOpen(false);}}/>}
        {request && customer.ready && customer.profile && !loginOpen &&
          <CustomerRequestModal key={(request.serviceId??'all')+':'+(request.consultantId??'team')} profile={customer.profile}
            services={services} consultants={consultants} initialServiceId={request.serviceId} initialConsultantId={request.consultantId}
            initialTopic={request.serviceId===heroServiceId?heroTopic:null} onBack={backFromRequest} onClose={()=>setRequest(null)}/>}
        {thankYou&&customer.ready&&customer.profile?.uid===thankYou.uid&&!loginOpen&&
          <CustomerThankYou reference={thankYou.reference} onClose={()=>setThankYou(null)}
            onDashboard={()=>{setThankYou(null);openDashboard();}}/>}
        <FloatingWhatsAppButton onOpenSupport={()=>openSupportFlow(null)} />
        <AppNavigation path={path} onNavigate={navigate} onDashboard={openDashboard} />
      </div>
    </MotionConfig>
  );
}

export default App;
