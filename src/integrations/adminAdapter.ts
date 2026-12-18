import { CONSULTANTS_DATA } from '../data/consultants';
import { getCanonicalServiceId, SERVICES_DATA } from '../data/services';
import { TESTIMONIALS_DATA } from '../data/testimonials';
import type {
  ConsultantProfile,
  ServiceId,
  ServiceItem,
  TestimonialItem,
} from '../types/consultation';

/**
 * Repository contract for Phase 4 & Future Admin Dashboard integration.
 * Supports filtering active consultants by service (many-to-many) and
 * displaying strictly approved testimonials.
 */
export interface ConsultationPlatformAdapter {
  getServices(): ServiceItem[];
  getActiveConsultants(serviceId?: ServiceId): ConsultantProfile[];
  getApprovedTestimonials(): TestimonialItem[];
}

export function filterActiveConsultants(
  consultants: ConsultantProfile[],
  serviceId?: ServiceId,
): ConsultantProfile[] {
  return consultants
    .filter((consultant) => consultant.isActive)
    .filter((consultant) =>
      serviceId ? consultant.serviceIds.some(id => getCanonicalServiceId(id) === getCanonicalServiceId(serviceId)) : true,
    )
    .map(consultant => ({ ...consultant, serviceIds: [...new Set(consultant.serviceIds.map(getCanonicalServiceId))] }))
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

export const consultationPlatform: ConsultationPlatformAdapter = {
  getServices: () => SERVICES_DATA,
  getActiveConsultants: (serviceId) =>
    filterActiveConsultants(CONSULTANTS_DATA, serviceId),
  getApprovedTestimonials: () =>
    TESTIMONIALS_DATA.filter((item) => item.isApproved).sort(
      (a, b) => a.sortOrder - b.sortOrder,
    ),
};
