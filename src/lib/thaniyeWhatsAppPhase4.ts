/** Phase 4 building block. This module is intentionally not wired to existing UI yet. */
export const THANIYE_BUSINESS_WHATSAPP = '917907204187';

export interface WhatsAppSelection {
  serviceId?: string;
  serviceName?: string;
  consultantId?: string;
  consultantNumber?: string | null;
  consultantActive?: boolean;
  businessNumber?: string;
}
export interface WhatsAppTarget {
  url: string;
  destination: 'consultant' | 'business';
  label: string;
  serviceId?: string;
  consultantId?: string;
}
export interface WhatsAppClickEvent {
  eventId: string;
  occurredAt: string;
  serviceId?: string;
  consultantId?: string;
  destination: 'consultant' | 'business';
  eventType: 'whatsapp_link_click';
}

/** Require international digits; never guess a country code. */
export function normalizeWhatsAppNumber(value?: string | null): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!/^\+?[\d\s()-]+$/.test(trimmed)) return null;
  const digits = trimmed.replace(/\D/g, '');
  return /^[1-9]\d{7,14}$/.test(digits) ? digits : null;
}

export function buildWhatsAppTarget(selection: WhatsAppSelection = {}): WhatsAppTarget | null {
  const individual = selection.consultantId && selection.consultantActive === true
    ? normalizeWhatsAppNumber(selection.consultantNumber) : null;
  const business = normalizeWhatsAppNumber(selection.businessNumber ?? THANIYE_BUSINESS_WHATSAPP);
  const number = individual || business;
  if (!number) return null;
  const destination = individual ? 'consultant' : 'business';
  const service = selection.serviceName?.trim();
  // The visitor can see and edit this draft in WhatsApp before sending it.
  const message = service
    ? `Hello Thaniye! I would like to know more about ${service} support.`
    : 'Hello Thaniye! I would like to know more about your consultation services.';
  return {
    url: `https://wa.me/${number}?text=${encodeURIComponent(message)}`,
    destination,
    label: individual ? 'Chat with consultant' : 'Chat with Thaniye support',
    serviceId: selection.serviceId,
    consultantId: individual ? selection.consultantId : undefined,
  };
}

/** Call only on an actual click; analytics persistence is a later phase. */
export function createWhatsAppClickEvent(target: WhatsAppTarget, eventId: string, now = new Date()): WhatsAppClickEvent {
  return {
    eventId,
    occurredAt: now.toISOString(),
    serviceId: target.serviceId,
    consultantId: target.consultantId,
    destination: target.destination,
    eventType: 'whatsapp_link_click',
  };
}
