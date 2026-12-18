import type { EngagementAnalyticsEvent } from '../types/consultation';

function generateEventId(): string {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return crypto.randomUUID();
  }
  return `evt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Privacy-first engagement event tracker prepared for the database phase.
 * Captures only: eventId, eventType, serviceId, optional consultantId,
 * destinationType, and clickedAtIso. Never stores conversation content or PII.
 */
export function trackEngagementEvent(
  event: Omit<EngagementAnalyticsEvent, 'eventId' | 'clickedAtIso'>,
): EngagementAnalyticsEvent {
  return {
    eventId: generateEventId(),
    clickedAtIso: new Date().toISOString(),
    ...event,
  };
}
