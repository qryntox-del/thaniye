import type { ConsultantProfile } from '../types/consultation';

/**
 * Centralized consultant registry compatible with future database/admin CMS hydration.
 * No fabricated consultant identities, qualifications, or WhatsApp numbers are added.
 * Active, verified consultant records populated by the admin dashboard render automatically.
 */
export const CONSULTANTS_DATA: ConsultantProfile[] = [];
