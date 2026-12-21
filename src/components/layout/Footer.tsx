import type { FC } from 'react';
import { MessageCircle } from 'lucide-react';
import { SITE_CONFIG } from '../../config/siteConfig';
import { trackEngagementEvent } from '../../integrations/analytics';
import { buildGeneralWhatsAppLink } from '../../integrations/whatsapp';
import type { ServiceId, ServiceItem } from '../../types/consultation';
import { BrandLogo } from '../ui/BrandLogo';
import type { LegalDocumentKey } from '../ui/LegalPlaceholderModal';

interface FooterProps {
  services: ServiceItem[];
  onFindConsultant: (serviceId: ServiceId) => void;
  onOpenSupport: () => void;
  onOpenLegal: (docKey: LegalDocumentKey) => void;
}

export const Footer: FC<FooterProps> = ({
  services,
  onFindConsultant,
  onOpenSupport,
  onOpenLegal,
}) => {
  const { email, hours, location } = SITE_CONFIG.contact;
  const generalWhatsApp = buildGeneralWhatsAppLink('official_business_general');
  const secondaryContactEntries = [email, hours, location].filter(
    (entry): entry is string => Boolean(entry),
  );

  return (
    <footer className="border-t border-[#D4D8C8] bg-[#F7F5EE] text-[#263326]">
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-8 lg:px-10">
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <BrandLogo showTagline />
            <p className="mt-5 max-w-sm text-sm leading-relaxed text-[#46513E]">
              {SITE_CONFIG.brand.heroHeadline}{' '}
              {SITE_CONFIG.brand.heroSupportingText}
            </p>
            <button
              type="button"
              onClick={onOpenSupport}
              className="mt-6 inline-flex min-h-[44px] items-center rounded-full bg-[#657342] px-6 py-2.5 text-sm font-semibold text-[#FFFFFF] transition-colors hover:bg-[#263326] cursor-pointer"
            >
              Get Support
            </button>
          </div>

          <div className="lg:col-span-2">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#657342]">
              Quick Links
            </p>
            <ul className="mt-4 space-y-2.5 text-sm text-[#46513E]">
              {[...SITE_CONFIG.navigation, {label: "Book an appointment", href: "#appointment"}, {label: "FAQs", href: "#faqs"}].map((item) => (
                <li key={item.href}>
                  <a
                    href={item.href === "#services" ? "/services" : item.href === "#consultants" ? "/consultants" : "/" + item.href}
                    className="inline-block py-1 transition-colors hover:text-[#263326]"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-3">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#657342]">
              Services
            </p>
            <ul className="mt-4 space-y-2.5 text-sm text-[#46513E]">
              {services.map((service) => (
                <li key={service.id}>
                  <button
                    type="button"
                    onClick={() => onFindConsultant(service.id)}
                    className="inline-block py-1 text-left transition-colors hover:text-[#263326] cursor-pointer"
                  >
                    {service.title}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-3">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#657342]">
              Contact
            </p>
            <div className="mt-4 space-y-3 text-sm text-[#46513E]">
              {generalWhatsApp.isReady && generalWhatsApp.deepLinkUrl && (
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-[#657342]">
                    WhatsApp
                  </p>
                  <a
                    href={generalWhatsApp.deepLinkUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => {
                      trackEngagementEvent({
                        eventType: 'whatsapp_link_click',
                        destinationType: 'official_business_general',
                      });
                    }}
                    className="mt-1 inline-flex items-center gap-2 font-semibold text-[#263326] transition-colors hover:text-[#657342]"
                  >
                    <MessageCircle className="h-4 w-4 text-[#657342]" aria-hidden="true" />
                    <span>{generalWhatsApp.displayNumber}</span>
                  </a>
                </div>
              )}

              {secondaryContactEntries.map((entry) => (
                <p key={entry}>{entry}</p>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-14 space-y-4 border-t border-[#D4D8C8] pt-8 text-xs leading-relaxed text-[#46513E]">
          <p>{SITE_CONFIG.disclaimers.medicalAndFinancial}</p>

          <div className="flex flex-col justify-between gap-4 pt-2 sm:flex-row sm:items-center">
            <p>
              &copy; {new Date().getFullYear()} {SITE_CONFIG.brand.name}. All
              rights reserved.
            </p>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <a
                href="/website-upgrade/privacy.html"
                className="py-1 underline decoration-[#D4D8C8] underline-offset-4 transition-colors hover:text-[#263326] hover:decoration-[#657342] cursor-pointer"
              >
                Privacy Policy
              </a>
              <button
                type="button"
                onClick={() => onOpenLegal('termsAndConditions')}
                className="py-1 underline decoration-[#D4D8C8] underline-offset-4 transition-colors hover:text-[#263326] hover:decoration-[#657342] cursor-pointer"
              >
                Terms and Conditions
              </button>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
};
