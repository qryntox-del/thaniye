import { useEffect, useState, type FC } from 'react';
import { AnimatePresence, motion, useReducedMotion, useScroll } from 'framer-motion';
import { ArrowUpRight, Menu, Search, X, CircleUserRound } from 'lucide-react';
import { SITE_CONFIG } from '../../config/siteConfig';
import { BrandLogo } from '../ui/BrandLogo';
import { CALM_EASE } from '../ui/MotionPrimitives';
import type { AccountNavigationState } from '../../customer/customerPresentation';

// Keep the complete navigation list for footer and section discovery.
const PRIMARY_NAVIGATION = SITE_CONFIG.navigation.filter(item =>
  ['#home', '#about', '#services', '#consultants'].includes(item.href),
);

interface NavbarProps {
  onOpenSupport: () => void;
  account:AccountNavigationState;
  onLogin:()=>void;
}

export const Navbar: FC<NavbarProps> = ({ onOpenSupport,account,onLogin }) => {
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeHref, setActiveHref] = useState<string>('#home');
  const shouldReduceMotion = useReducedMotion();
  const { scrollYProgress } = useScroll();

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const sectionIds = SITE_CONFIG.navigation.map((item) =>
      item.href.replace('#', ''),
    );
    const elements = sectionIds
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);

        if (visible.length > 0 && visible[0]?.target.id) {
          setActiveHref(`#${visible[0].target.id}`);
        }
      },
      {
        rootMargin: '-25% 0px -55% 0px',
        threshold: [0.15, 0.4, 0.7],
      },
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleNavClick = (href: string) => {
    setActiveHref(href);
    setMobileOpen(false);
  };

  const openSearch = () => {
    setMobileOpen(false);
    window.dispatchEvent(new CustomEvent("thaniye:open-search"));
  };

  return (
    <header
      className={`sticky top-0 z-40 transition-all duration-300 ${
        isScrolled
          ? 'border-b border-[#D4D8C8] bg-[#F7F5EE]/95 shadow-[0_8px_24px_-20px_rgba(35,73,54,0.22)] backdrop-blur-md'
          : 'border-b border-transparent bg-[#F7F5EE]/85 backdrop-blur-sm'
      }`}
    >
      <div className="tc-navbar-row mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-8 lg:px-10">
        <a
          href="/#home"
          onClick={() => handleNavClick('#home')}
          aria-label="Thaniye Home"
          className="tc-navbar-brand rounded-md focus-visible:outline-offset-4"
        >
          <BrandLogo showTagline />
        </a>

        <nav
          aria-label="Primary Navigation"
          className="hidden items-center gap-6 lg:flex xl:gap-8"
        >
          {PRIMARY_NAVIGATION.map((item) => {
            const isActive = activeHref === item.href;
            return (
              <a
                key={item.href}
                href={item.href === "#services" ? "/services" : item.href === "#consultants" ? "/consultants" : "/" + item.href}
                onClick={() => handleNavClick(item.href)}
                aria-current={isActive ? 'location' : undefined}
                className={`group relative py-1.5 text-sm font-medium transition-colors duration-200 ${
                  isActive
                    ? 'text-[#263326]'
                    : 'text-[#54625A] hover:text-[#263326]'
                }`}
              >
                {item.label}
                {isActive ? (
                  <motion.span
                    layoutId="nav-active-underline"
                    transition={{
                      duration: shouldReduceMotion ? 0 : 0.3,
                      ease: CALM_EASE,
                    }}
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-0.5 h-[1.75px] bg-[#657342]"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-0.5 h-[1.5px] origin-left scale-x-0 bg-[#657342]/65 transition-transform duration-300 group-hover:scale-x-100"
                  />
                )}
              </a>
            );
          })}
        </nav>

        <div className="tc-navbar-actions flex items-center gap-2 sm:gap-3">
          <button type="button" className="client-search-trigger tc-header-search" onClick={openSearch} aria-label="Search" aria-haspopup="dialog" title="Search"><Search size={21} aria-hidden="true" /></button>
          <button type="button" className="tc-nav-login" aria-label={account.ariaLabel} aria-busy={account.pending||undefined} onClick={()=>{setMobileOpen(false);onLogin();}}>
            <CircleUserRound size={17} aria-hidden="true"/>
            <span className="tc-nav-name" style={{width:'clamp(5ch, 11vw, 10ch)',textAlign:'center'}} aria-hidden="true">{account.pending
              ? <span style={{display:'block',height:'0.64em',width:'50%',margin:'0.43em auto',borderRadius:'999px',background:'#E1E5D8'}}/>
              : account.label}
            </span>
          </button>
          <motion.button
            type="button"
            onClick={onOpenSupport}
            whileHover={shouldReduceMotion ? undefined : { y: -1.5 }}
            whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
            className="tc-desktop-support group hidden lg:inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#657342] px-6 py-2.5 text-sm font-medium text-[#F7F5EE] shadow-xs transition-colors duration-200 hover:bg-[#263326] cursor-pointer"
          >
            <span>Get Support</span>
            <ArrowUpRight
              className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
              aria-hidden="true"
            />
          </motion.button>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-controls="mobile-navigation-drawer"
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#D4D8C8] bg-[#FFFFFF] text-[#263326] transition-colors hover:border-[#657342]/45 lg:hidden cursor-pointer"
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={mobileOpen ? 'close' : 'open'}
              initial={shouldReduceMotion ? undefined : { opacity: 0, rotate: -45 }}
              animate={{ opacity: 1, rotate: 0 }}
              exit={shouldReduceMotion ? undefined : { opacity: 0, rotate: 45 }}
              transition={{ duration: shouldReduceMotion ? 0 : 0.16 }}
              className="inline-flex"
            >
              {mobileOpen ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </motion.span>
          </AnimatePresence>
        </button>
        </div>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            id="mobile-navigation-drawer"
            initial={
              shouldReduceMotion ? { opacity: 1 } : { opacity: 0, height: 0 }
            }
            animate={{ opacity: 1, height: 'auto' }}
            exit={
              shouldReduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }
            }
            transition={{
              duration: shouldReduceMotion ? 0 : 0.28,
              ease: CALM_EASE,
            }}
            className="overflow-hidden border-t border-[#D4D8C8] bg-[#FFFFFF] lg:hidden"
          >
            <div className="mx-auto flex max-w-7xl flex-col gap-1 px-4 py-5 sm:px-8">
              {PRIMARY_NAVIGATION.map((item, idx) => {
                const isActive = activeHref === item.href;
                return (
                  <motion.a
                    key={item.href}
                    href={item.href === "#services" ? "/services" : item.href === "#consultants" ? "/consultants" : "/" + item.href}
                    onClick={() => handleNavClick(item.href)}
                    initial={
                      shouldReduceMotion ? undefined : { opacity: 0, x: -8 }
                    }
                    animate={{ opacity: 1, x: 0 }}
                    transition={{
                      duration: shouldReduceMotion ? 0 : 0.22,
                      delay: shouldReduceMotion ? 0 : idx * 0.04,
                    }}
                    className={`flex min-h-[44px] items-center justify-between rounded-xl px-3.5 py-2.5 text-base font-medium transition-colors ${
                      isActive
                        ? 'bg-[#EEF2E6]/70 text-[#263326]'
                        : 'text-[#263326] hover:bg-[#F7F5EE] hover:text-[#657342]'
                    }`}
                  >
                    <span>{item.label}</span>

                  </motion.a>
                );
              })}
              <button type="button" className="tc-drawer-search" onClick={openSearch}><Search size={18}/> Search</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <motion.div className="odyssey-scroll-progress" style={{ scaleX: scrollYProgress }} aria-hidden="true" />
    </header>
  );
};
