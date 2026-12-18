import { useState, type FC, type KeyboardEvent } from 'react';
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  type PanInfo,
} from 'framer-motion';
import { ChevronLeft, ChevronRight, Quote } from 'lucide-react';
import type { TestimonialItem } from '../../types/consultation';
import { CALM_EASE, Reveal } from '../ui/MotionPrimitives';

interface TestimonialsSectionProps {
  testimonials: TestimonialItem[];
}

export const TestimonialsSection: FC<TestimonialsSectionProps> = ({
  testimonials,
}) => {
  const approvedTestimonials = testimonials.filter((item) => item.isApproved);
  const [activeIndex, setActiveIndex] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const shouldReduceMotion = useReducedMotion();

  // Hide the public section until genuine, client-approved testimonials exist.
  if (approvedTestimonials.length === 0) {
    return null;
  }

  const safeIndex =
    activeIndex >= approvedTestimonials.length ? 0 : activeIndex;
  const currentItem = approvedTestimonials[safeIndex] ?? approvedTestimonials[0];
  const hasMultiple = approvedTestimonials.length > 1;

  const handlePrev = () => {
    setDirection(-1);
    setActiveIndex((prev) =>
      prev <= 0 ? approvedTestimonials.length - 1 : prev - 1,
    );
  };

  const handleNext = () => {
    setDirection(1);
    setActiveIndex((prev) =>
      prev >= approvedTestimonials.length - 1 ? 0 : prev + 1,
    );
  };

  const handleSelectIndex = (index: number) => {
    setDirection(index >= safeIndex ? 1 : -1);
    setActiveIndex(index);
  };

  const handleDragEnd = (
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo,
  ) => {
    if (!hasMultiple) return;
    if (info.offset.x < -50) {
      handleNext();
    } else if (info.offset.x > 50) {
      handlePrev();
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!hasMultiple) return;
    if (event.key === 'ArrowLeft') {
      handlePrev();
    } else if (event.key === 'ArrowRight') {
      handleNext();
    }
  };

  return (
    <section
      aria-label="Client Experiences"
      className="bg-[#F7F5EE] py-20 sm:py-24 lg:py-28"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-8 lg:px-10">
        <Reveal>
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#657342]">
              Client Stories
            </p>
            <h2 className="font-display mt-3 text-4xl font-semibold tracking-tight text-[#263326] sm:text-5xl">
              Words from people we&apos;ve supported
            </h2>
          </div>
        </Reveal>

        <div
          tabIndex={0}
          onKeyDown={handleKeyDown}
          className="mx-auto mt-12 max-w-4xl rounded-3xl focus-visible:outline-offset-4"
        >
          <div className="relative overflow-hidden rounded-3xl border border-[#D4D8C8] bg-gradient-to-b from-[#FFFFFF] to-[#F7F5EE] p-7 shadow-[0_18px_40px_-28px_rgba(35,73,54,0.18)] sm:p-10">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#E8EBDD] text-[#657342]">
                <Quote className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="rounded-full border border-[#D4D8C8] bg-[#FFFFFF] px-3.5 py-1 text-xs font-medium text-[#657342]">
                {currentItem.serviceLabel}
              </span>
            </div>

            <div className="mt-7 min-h-[140px]">
              <AnimatePresence mode="wait" initial={false}>
                <motion.figure
                  key={currentItem.id}
                  drag={hasMultiple && !shouldReduceMotion ? 'x' : false}
                  dragConstraints={{ left: 0, right: 0 }}
                  dragElastic={0.2}
                  onDragEnd={handleDragEnd}
                  initial={
                    shouldReduceMotion
                      ? false
                      : { opacity: 0.01, x: direction * 22 }
                  }
                  animate={{ opacity: 1, x: 0 }}
                  exit={
                    shouldReduceMotion
                      ? { opacity: 0 }
                      : { opacity: 0, x: direction * -22 }
                  }
                  transition={{
                    duration: shouldReduceMotion ? 0 : 0.32,
                    ease: CALM_EASE,
                  }}
                >
                  <blockquote className="font-display text-2xl leading-relaxed text-[#263326] sm:text-[1.75rem]">
                    &ldquo;{currentItem.quote}&rdquo;
                  </blockquote>
                  <figcaption className="mt-8 flex flex-col justify-between gap-2 border-t border-[#D4D8C8] pt-5 sm:flex-row sm:items-center">
                    <p className="text-sm font-semibold text-[#263326]">
                      {currentItem.reviewerName}
                    </p>
                    <span className="text-xs text-[#46513E]">
                      {currentItem.publishedDateLabel}
                    </span>
                  </figcaption>
                </motion.figure>
              </AnimatePresence>
            </div>

            {hasMultiple && (
              <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-[#D4D8C8] pt-6">
                <div
                  className="flex items-center gap-2"
                  role="tablist"
                  aria-label="Client stories"
                >
                  {approvedTestimonials.map((item, idx) => {
                    const isActive = idx === safeIndex;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        aria-label={`Show story ${idx + 1}`}
                        onClick={() => handleSelectIndex(idx)}
                        className={`h-2.5 rounded-full transition-all duration-200 cursor-pointer ${
                          isActive
                            ? 'w-7 bg-[#657342]'
                            : 'w-2.5 bg-[#D4D8C8] hover:bg-[#657342]/45'
                        }`}
                      />
                    );
                  })}
                  <span className="ml-2 font-mono text-xs text-[#46513E]">
                    {String(safeIndex + 1).padStart(2, '0')} /{' '}
                    {String(approvedTestimonials.length).padStart(2, '0')}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handlePrev}
                    aria-label="Previous story"
                    className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#D4D8C8] bg-[#F7F5EE] text-[#263326] transition-colors hover:border-[#657342] hover:bg-[#E8EBDD] cursor-pointer"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={handleNext}
                    aria-label="Next story"
                    className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#D4D8C8] bg-[#F7F5EE] text-[#263326] transition-colors hover:border-[#657342] hover:bg-[#E8EBDD] cursor-pointer"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
