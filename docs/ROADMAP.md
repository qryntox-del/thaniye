# Thaniye — Project Roadmap & Architecture Plan

**Tagline:** *A Support to Succeed Alone*  
**Stack:** React · Vite · TypeScript · Tailwind CSS · Framer Motion · Lucide Icons

---

## Completed Phases

### Phase 1 — Foundation & Design System (Complete)
- Scaffolded Vite + React + TypeScript + Tailwind CSS + Framer Motion project.
- Established core Olive Green (`#556B2F`), Deep Forest (`#234936`), Soft Olive (`#E8EDDF`), Ivory White (`#FAF9F4`), and Pure White (`#FFFFFF`) palette.
- Created centralized data registries (`src/data/services.ts`, `src/data/consultants.ts`, `src/data/testimonials.ts`) and integration adapters (`src/integrations/`).

### Phase 2 — UI/UX & Motion Refinement (Complete)
- Added scroll-aware sticky navigation, image reveals, consultant profile dialog, legal information dialogs, and reduced-motion accessibility support.

### Phase 3 — Customer Experience & Consultant Selection System (Complete)
- Simplified customer interface with `Manrope` body typography, clear hierarchy, zero visible developer labels, and hidden unconfigured contact fields.
- Redesigned all seven service cards with glossy surfaces, subtle highlights, and direct **Find a Consultant** actions.
- Built the streamlined 2-step **Get Support** flow (`Select a Service -> View Matching Consultants -> Connect on WhatsApp`) with zero registration barriers or sensitive data collection.
- Hardened scroll reveal primitives (`src/components/ui/MotionPrimitives.tsx`) with `amount: 'some'` and fallback visibility timers so no content ever remains hidden.
- Updated `ConsultantProfile` and `TestimonialItem` schemas for multi-service consultant mapping, verified qualification gating, approved-only testimonials, and clean empty states.

---

## Phase 4 — Live WhatsApp Integration & Client Content Onboarding (Upcoming)
- Connect verified consultant profiles, portraits, languages, availability statuses, and verified qualifications.
- Enable validated WhatsApp E.164 numbers per consultant (`src/integrations/whatsapp.ts`) so **Connect on WhatsApp** opens verified `https://wa.me/...` links.
- Publish client-approved testimonials into the swipeable carousel (`src/components/sections/TestimonialsSection.tsx`).
- Populate official contact channels and legal documents (`src/config/siteConfig.ts`).

---

## Future Admin Dashboard & Analytics Architecture (Planned)

> **Important Scope Boundary:** No admin authentication, database, or analytics backend is implemented in Phase 3. The requirements below define the target architecture for future phases.

### 1. Core Admin Capabilities
- **Secure Admin Authentication:** Protected role-based sign-in for authorized Thaniye administrators.
- **Professional Animated Dashboard:** Calm, responsive management workspace matching Thaniye's visual language.
- **Consultant & Service Management:** Create, edit, activate/deactivate (`isActive`), verify (`isVerified`), and map consultants across multiple services (`serviceIds`).
- **WhatsApp Number Management:** Update and validate per-consultant E.164 WhatsApp numbers.
- **Approved Reviews Management:** Upload, edit, approve (`isApproved`), reorder, and remove genuine client testimonials.
- **Website Settings Management:** Manage brand contact channels, hours, legal pages, and visibility flags without code edits.

### 2. Engagement Analytics & Reporting
- **Time-Granular Reporting:** Daily, monthly, and yearly views with interactive charts and date-range filters.
- **Metrics Tracked:**
  - WhatsApp button click counts (`whatsapp_link_click`)
  - Consultant-wise engagement statistics (`consultantId`)
  - Service-wise engagement statistics (`serviceId`)
- **Planned Event Schema** (see `EngagementAnalyticsEvent` in `src/types/consultation.ts`):
  ```ts
  interface EngagementAnalyticsEvent {
    eventType: 'service_selected' | 'consultant_viewed' | 'whatsapp_link_click';
    timestampIso: string;
    serviceId: ServiceId;
    consultantId?: string;
  }
  ```

### 3. Privacy & Accuracy Guardrails
- **No Sensitive Customer Data:** Analytics must **never** record private conversation content, customer names, phone numbers, medical notes, or financial details.
- **Accurate Metric Labeling:** WhatsApp link clicks measure outbound connection button clicks only—they must **never** be presented as confirmed consultations or guaranteed sent messages.
