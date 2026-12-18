export type ServiceId =
  | 'mental-wellness'
  | 'family-relationships'
  | 'career-personal-growth'
  | 'health-lifestyle'
  | 'peace-happiness'
  | 'lifestyle-coaching'
  | 'financial-advisory-support';

export interface ServiceItem {
  id: ServiceId;
  code: string;
  title: string;
  shortTag: string;
  summary: string;
  description: string;
  focusAreas: string[];
  scopeNote: string;
  iconName:
    | 'BrainHeart'
    | 'Users'
    | 'Compass'
    | 'Leaf'
    | 'Sun'
    | 'Sparkles'
    | 'Wallet';
}

export type AvailabilityStatus = 'available' | 'by-appointment' | 'unavailable';

export interface ConsultantProfile {
  id: string;
  photoUrl: string | null;
  photoRevision?: number;
  fullName: string;
  specialization: string;
  serviceIds: ServiceId[];
  bio: string;
  qualifications: string[] | null;
  /** Publish only after the client verifies the professional’s experience. */
  experienceYears?: number | null;
  feeInr?: number | null;
  durationMinutes?: number | null;
  isVerified: boolean;
  languages: string[];
  availabilityStatus: AvailabilityStatus;
  whatsappNumber: string | null;
  isActive: boolean;
  sortOrder: number;
}

export interface TestimonialItem {
  id: string;
  quote: string;
  reviewerName: string;
  serviceId: ServiceId;
  serviceLabel: string;
  publishedDateLabel: string;
  isApproved: boolean;
  sortOrder: number;
}

export type EngagementEventType =
  | 'service_selected'
  | 'consultant_viewed'
  | 'whatsapp_link_click';

export type WhatsAppDestinationType =
  | 'official_business_general'
  | 'official_business_service'
  | 'official_business_fallback'
  | 'official_business_floating'
  | 'consultant_whatsapp';

/**
 * Privacy-preserving engagement analytics schema for Phase 4 & future database.
 * Never records private conversation contents or sensitive customer data.
 * WhatsApp link clicks measure outbound click intent only, not confirmed consultations.
 */
export interface EngagementAnalyticsEvent {
  eventId: string;
  eventType: EngagementEventType;
  serviceId?: ServiceId;
  consultantId?: string;
  destinationType?: WhatsAppDestinationType;
  clickedAtIso: string;
}
