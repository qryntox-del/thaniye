import type {
  ConsultantProfile,
  ServiceId,
  ServiceItem
} from '../../types/consultation';

import { ArrowUpRight } from 'lucide-react';
import { MediaImage } from './MediaImage';

interface ConsultantCardProps {
  consultant: ConsultantProfile;
  services: ServiceItem[];
  activeServiceId?: ServiceId;
  onViewProfile: (c: ConsultantProfile) => void;
}

export function ConsultantCard({
  consultant: c,
  onViewProfile
}: ConsultantCardProps) {

  return (
    <article className="group flex h-full flex-col rounded-[24px] border border-[#D4D8C8]/60 bg-white p-3 transition-all duration-300 hover:-translate-y-1 hover:shadow-lg">

      <button
        type="button"
        aria-label={`View profile of ${c.fullName}`}
        onClick={() => onViewProfile(c)}
        className="relative block w-full overflow-hidden rounded-[18px] text-left"
      >
        <MediaImage
          url={c.photoUrl}
          revision={c.photoRevision}
          alt={c.fullName}
          person
          className="aspect-[4/4.5] w-full overflow-hidden bg-[#E8EBDD] transition-transform duration-500 group-hover:scale-[1.025]"
        />

        <span className="absolute bottom-3 left-3 rounded-full bg-white/95 px-3 py-1.5 text-xs font-medium text-[#263326]">
          {c.availabilityStatus === 'available'
            ? 'Accepting enquiries'
            : c.availabilityStatus === 'unavailable'
            ? 'Currently unavailable'
            : 'By appointment'}
        </span>
      </button>

      <div className="flex flex-1 flex-col px-2 pb-2 pt-5">

        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#657342]">
          {c.specialization}
          {c.isVerified &&
           c.experienceYears != null &&
           Number.isFinite(c.experienceYears) &&
           c.experienceYears >= 0
            ? ` | ${c.experienceYears} years`
            : ''}
        </p>

        <h3 className="font-display mt-2 text-[30px] leading-tight text-[#263326]">
          {c.fullName}
        </h3>

        {c.isVerified && c.qualifications?.length ? (
          <p className="mt-2 text-xs leading-relaxed text-[#657342]">
            {c.qualifications.join(' | ')}
          </p>
        ) : null}

        <p className="mt-4 line-clamp-3 text-sm leading-relaxed text-[#46513E]">
          {c.bio}
        </p>

        {c.languages.length > 0 && (
          <p className="mt-3 text-xs text-[#46513E]">
            {c.languages.join(' | ')}
          </p>
        )}

        <div className="mt-auto pt-5">
          <div className="flex items-center justify-between gap-3 border-t border-[#D4D8C8]/70 pt-4">

            <div>
              <p className="text-xs text-[#657342]">
                Consultation
              </p>
              <p className="mt-1 text-sm font-medium text-[#263326]">
                {c.feeInr != null
                  ? new Intl.NumberFormat('en-IN', {
                      style: 'currency',
                      currency: 'INR',
                      maximumFractionDigits: 0
                    }).format(c.feeInr)
                  : 'Contact for details'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => onViewProfile(c)}
              className="inline-flex items-center gap-2 rounded-full border border-[#657342]/40 px-4 py-3 text-xs font-medium text-[#263326] transition-colors hover:bg-[#657342] hover:text-white"
            >
              View profile
              <ArrowUpRight size={15} aria-hidden="true" />
            </button>

          </div>
        </div>

      </div>
    </article>
  );
}