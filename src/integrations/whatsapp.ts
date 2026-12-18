import { WHATSAPP_CONFIG } from '../config/whatsappConfig';
import type {
  ConsultantProfile,
  ServiceItem,
  WhatsAppDestinationType,
} from '../types/consultation';

export interface WhatsAppLinkInfo {
  isReady: boolean;
  deepLinkUrl: string | null;
  message: string;
  destinationType: WhatsAppDestinationType;
  displayNumber: string;
}

export interface ConsultantWhatsAppResolution extends WhatsAppLinkInfo {
  mode: 'consultant' | 'official_fallback';
  buttonLabel: string;
  fallbackNote: string | null;
}

export function sanitizeWhatsAppDigits(
  rawNumber: string | null | undefined,
): string | null {
  if (!rawNumber) return null;
  const digits = rawNumber.replace(/[^\d]/g, '');
  if (digits.length < 8 || /^0+$/.test(digits)) {
    return null;
  }
  return digits;
}

export function buildWaMeUrl(digits: string, message: string): string {
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function buildGeneralWhatsAppLink(
  destinationType: Extract<
    WhatsAppDestinationType,
    'official_business_general' | 'official_business_floating'
  > = 'official_business_general',
): WhatsAppLinkInfo {
  const digits = sanitizeWhatsAppDigits(
    WHATSAPP_CONFIG.officialNumberNormalized,
  );
  const message = WHATSAPP_CONFIG.defaultGreeting;

  if (!WHATSAPP_CONFIG.isEnabled || !digits) {
    return {
      isReady: false,
      deepLinkUrl: null,
      message,
      destinationType,
      displayNumber: WHATSAPP_CONFIG.officialNumberDisplay,
    };
  }

  return {
    isReady: true,
    deepLinkUrl: buildWaMeUrl(digits, message),
    message,
    destinationType,
    displayNumber: WHATSAPP_CONFIG.officialNumberDisplay,
  };
}

export function buildServiceWhatsAppLink(
  service: ServiceItem,
): WhatsAppLinkInfo {
  const digits = sanitizeWhatsAppDigits(
    WHATSAPP_CONFIG.officialNumberNormalized,
  );
  const message = WHATSAPP_CONFIG.buildServiceMessage(service.title);

  if (!WHATSAPP_CONFIG.isEnabled || !digits) {
    return {
      isReady: false,
      deepLinkUrl: null,
      message,
      destinationType: 'official_business_service',
      displayNumber: WHATSAPP_CONFIG.officialNumberDisplay,
    };
  }

  return {
    isReady: true,
    deepLinkUrl: buildWaMeUrl(digits, message),
    message,
    destinationType: 'official_business_service',
    displayNumber: WHATSAPP_CONFIG.officialNumberDisplay,
  };
}

/**
 * Resolves a consultant's assigned WhatsApp number when active and valid.
 * If an individual consultant number is unavailable, falls back cleanly to
 * the clearly labelled official Thaniye business WhatsApp option.
 */
export function buildConsultantWhatsAppLink(
  consultant: ConsultantProfile,
  service?: ServiceItem,
): ConsultantWhatsAppResolution {
  const serviceLabel = service ? service.title : consultant.specialization;
  const consultantDigits = consultant.isActive
    ? sanitizeWhatsAppDigits(consultant.whatsappNumber)
    : null;

  if (consultantDigits) {
    const message = [
      `Hello ${consultant.fullName}!`,
      `I found your profile on Thaniye and would like to connect regarding ${serviceLabel}.`,
    ].join(' ');

    return {
      mode: 'consultant',
      isReady: true,
      deepLinkUrl: buildWaMeUrl(consultantDigits, message),
      message,
      destinationType: 'consultant_whatsapp',
      displayNumber: consultant.whatsappNumber ?? consultantDigits,
      buttonLabel: 'Connect on WhatsApp',
      fallbackNote: null,
    };
  }

  const officialDigits = sanitizeWhatsAppDigits(
    WHATSAPP_CONFIG.officialNumberNormalized,
  );
  const fallbackMessage = WHATSAPP_CONFIG.buildConsultantFallbackMessage(
    consultant.fullName,
    service?.title,
  );

  return {
    mode: 'official_fallback',
    isReady: Boolean(WHATSAPP_CONFIG.isEnabled && officialDigits),
    deepLinkUrl:
      WHATSAPP_CONFIG.isEnabled && officialDigits
        ? buildWaMeUrl(officialDigits, fallbackMessage)
        : null,
    message: fallbackMessage,
    destinationType: 'official_business_fallback',
    displayNumber: WHATSAPP_CONFIG.officialNumberDisplay,
    buttonLabel: 'Connect via Thaniye Support',
    fallbackNote: `Official Thaniye WhatsApp (${WHATSAPP_CONFIG.officialNumberDisplay})`,
  };
}
