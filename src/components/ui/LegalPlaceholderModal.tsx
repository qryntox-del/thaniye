import { useEffect, type FC } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Shield, X } from 'lucide-react';
import { SITE_CONFIG } from '../../config/siteConfig';
import { CALM_EASE } from './MotionPrimitives';

export type LegalDocumentKey = 'privacyPolicy' | 'termsAndConditions';

interface LegalPlaceholderModalProps {
  docKey: LegalDocumentKey | null;
  onClose: () => void;
}

export const LegalPlaceholderModal: FC<LegalPlaceholderModalProps> = ({
  docKey,
  onClose,
}) => {
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    if (!docKey) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [docKey, onClose]);

  const content = docKey ? SITE_CONFIG.legal[docKey] : null;

  return (
    <AnimatePresence>
      {content && (
        <motion.div
          initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0 }}
          transition={{ duration: shouldReduceMotion ? 0 : 0.2 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C2A22]/55 p-4 backdrop-blur-xs"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="legal-modal-title"
            initial={
              shouldReduceMotion
                ? { opacity: 1 }
                : { opacity: 0, y: 14, scale: 0.98 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              shouldReduceMotion
                ? { opacity: 0 }
                : { opacity: 0, y: 10, scale: 0.98 }
            }
            transition={{
              duration: shouldReduceMotion ? 0 : 0.26,
              ease: CALM_EASE,
            }}
            onClick={(event) => event.stopPropagation()}
            className="w-full max-w-lg max-h-[85dvh] overflow-y-auto rounded-3xl border border-[#E5E2D7] bg-[#FAF9F4] p-6 sm:p-8"
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#E5E2D7] pb-4">
              <div className="flex items-center gap-3">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#EEF2E6] text-[#556B2F]">
                  <Shield className="h-4 w-4" aria-hidden="true" />
                </span>
                <h2
                  id="legal-modal-title"
                  className="font-display text-2xl font-medium text-[#234936] sm:text-3xl"
                >
                  {content.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close legal placeholder dialog"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#E5E2D7] bg-[#FFFFFF] text-[#234936] transition-colors hover:border-[#556B2F] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-5 text-sm leading-relaxed text-[#54625A]">
              {content.summary}
            </p>

            <ul className="mt-4 space-y-2.5 rounded-2xl border border-[#E5E2D7] bg-[#FFFFFF] p-4 text-xs leading-relaxed text-[#1C2A22]">
              {content.points.map((point) => (
                <li key={point} className="flex items-start gap-2">
                  <span
                    className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#556B2F]"
                    aria-hidden="true"
                  />
                  <span>{point}</span>
                </li>
              ))}
            </ul>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-[#234936] px-6 py-2.5 text-sm font-medium text-[#FAF9F4] transition-colors hover:bg-[#556B2F] cursor-pointer"
              >
                Understood
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
