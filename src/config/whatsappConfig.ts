export interface WhatsAppConfig {
  officialNumberDisplay: string;
  officialNumberNormalized: string;
  isEnabled: boolean;
  floatingButtonEnabled: boolean;
  defaultGreeting: string;
  buildServiceMessage: (serviceTitle: string) => string;
  buildConsultantFallbackMessage: (
    consultantName: string,
    serviceTitle?: string,
  ) => string;
}

/**
 * Centralized WhatsApp configuration prepared for future Admin Dashboard
 * website-settings management.
 */
export const WHATSAPP_CONFIG: WhatsAppConfig = {
  officialNumberDisplay: '+91 79072 04187',
  officialNumberNormalized: '917907204187',
  isEnabled: true,
  floatingButtonEnabled: true,
  defaultGreeting:
    'Hello Thaniye! I would like to connect with the Thaniye support team.',
  buildServiceMessage: (serviceTitle: string) =>
    `Hello Thaniye! I would like to connect with a ${serviceTitle} consultant.`,
  buildConsultantFallbackMessage: (
    consultantName: string,
    serviceTitle?: string,
  ) =>
    serviceTitle
      ? `Hello Thaniye! I would like to connect regarding ${serviceTitle} support (consultant inquiry: ${consultantName}).`
      : `Hello Thaniye! I would like to connect regarding support with ${consultantName}.`,
};

export function setOfficialContact(digits:string) {
  if(!/^[1-9]\d{7,14}$/.test(digits))return;
  WHATSAPP_CONFIG.officialNumberNormalized=digits;
  WHATSAPP_CONFIG.officialNumberDisplay=/^91\d{10}$/.test(digits)?'+91 '+digits.slice(2,7)+' '+digits.slice(7):'+'+digits;
}
