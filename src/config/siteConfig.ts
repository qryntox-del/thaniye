import { WHATSAPP_CONFIG } from './whatsappConfig';

export interface NavLinkItem {
  label: string;
  href: string;
}

export const SITE_CONFIG = {
  brand: {
    name: 'THANIYE',
    tagline: "You don't have to face it alone.",
    heroHeadline: "You don't have to face it alone.",
    heroSupportingText:
      'Online support for your mental wellbeing, financial awareness and everyday lifestyle.',
  },
  navigation: [
    { label: 'Home', href: '#home' },
    { label: 'About Us', href: '#about' },
    { label: 'Services', href: '#services' },
    { label: 'Consultants', href: '#consultants' },
    { label: 'Gallery', href: '#gallery' },
    { label: 'How it works', href: '#how-it-works' },
    { label: 'Contact', href: '#contact' },
  ] satisfies NavLinkItem[],
  /**
   * Official WhatsApp channel is active via WHATSAPP_CONFIG.
   * Unconfigured optional fields remain `null` so the UI stays clean.
   */
  contact: {
    get whatsappDisplay() { return WHATSAPP_CONFIG.officialNumberDisplay; },
    get whatsappNormalized() { return WHATSAPP_CONFIG.officialNumberNormalized; },
    email: null as string | null,
    hours: null as string | null,
    location: null as string | null,
  },
  disclaimers: {
    medicalAndFinancial:
      'Online consultations are delivered within each professional’s qualifications and scope. Thaniye is not an emergency service.',
  },
  legal: {
    privacyPolicy: {
      title: 'Privacy Policy',
      summary:
        'Thaniye respects your privacy and keeps your browsing experience simple and uncluttered.',
      points: [
        'You can explore services without creating a profile. Your consented support details are saved for the authorised care team. Only the request reference is included in the prepared WhatsApp message. Avoid sharing sensitive health or financial information.',
        'This is preliminary information, not the final privacy policy. Data handling, retention and consent details must be approved before live booking.',
      ],
    },
    termsAndConditions: {
      title: 'Terms and Conditions',
      summary:
        'Preliminary service information. Full approved terms will be published before live booking.',
      points: [
        'Consultations must remain within professional qualifications and scope; age-specific safeguards, consent and appropriate referrals apply.',
        'Complete service terms and session policies will be published here once confirmed.',
      ],
    },
  },
} as const;
