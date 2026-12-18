import { useEffect, useRef, useState, type FC, type ReactNode } from 'react';
import {
  motion,
  useInView,
  useReducedMotion,
  type Variants,
} from 'framer-motion';

export const CALM_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

/**
 * Ensures animated sections become visible reliably via IntersectionObserver
 * (`amount: 'some'`) AND guarantees visibility via a fallback timer even if
 * scroll triggers fail in constrained environments.
 */
function useSafeReveal(ref: React.RefObject<HTMLDivElement | null>): boolean {
  const isInView = useInView(ref, { once: true, amount: 'some' });
  const [fallbackVisible, setFallbackVisible] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setFallbackVisible(true);
    }, 700);
    return () => window.clearTimeout(timer);
  }, []);

  return isInView || fallbackVisible;
}

interface RevealProps {
  children: ReactNode;
  delay?: number;
  yOffset?: number;
  className?: string;
}

export const Reveal: FC<RevealProps> = ({
  children,
  delay = 0,
  yOffset = 14,
  className = '',
}) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const shouldReduceMotion = useReducedMotion();
  const isVisible = useSafeReveal(ref);

  return (
    <motion.div
      ref={ref}
      initial={shouldReduceMotion ? false : { opacity: 0.01, y: yOffset }}
      animate={
        isVisible || shouldReduceMotion
          ? { opacity: 1, y: 0 }
          : { opacity: 0.01, y: yOffset }
      }
      transition={{
        duration: shouldReduceMotion ? 0 : 0.55,
        delay: shouldReduceMotion ? 0 : delay,
        ease: CALM_EASE,
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

interface ImageRevealProps {
  children: ReactNode;
  delay?: number;
  className?: string;
}

export const ImageReveal: FC<ImageRevealProps> = ({
  children,
  delay = 0.08,
  className = '',
}) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const shouldReduceMotion = useReducedMotion();
  const isVisible = useSafeReveal(ref);

  return (
    <motion.div
      ref={ref}
      initial={
        shouldReduceMotion ? false : { opacity: 0.01, scale: 1.025, y: 10 }
      }
      animate={
        isVisible || shouldReduceMotion
          ? { opacity: 1, scale: 1, y: 0 }
          : { opacity: 0.01, scale: 1.025, y: 10 }
      }
      transition={{
        duration: shouldReduceMotion ? 0 : 0.7,
        delay: shouldReduceMotion ? 0 : delay,
        ease: CALM_EASE,
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

interface StaggerContainerProps {
  children: ReactNode;
  className?: string;
  staggerDelay?: number;
}

export const StaggerContainer: FC<StaggerContainerProps> = ({
  children,
  className = '',
  staggerDelay = 0.06,
}) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const shouldReduceMotion = useReducedMotion();
  const isVisible = useSafeReveal(ref);

  const variants: Variants = {
    hidden: {},
    visible: {
      transition: {
        staggerChildren: shouldReduceMotion ? 0 : staggerDelay,
      },
    },
  };

  return (
    <motion.div
      ref={ref}
      variants={variants}
      initial={shouldReduceMotion ? 'visible' : 'hidden'}
      animate={isVisible || shouldReduceMotion ? 'visible' : 'hidden'}
      className={className}
    >
      {children}
    </motion.div>
  );
};

interface StaggerItemProps {
  children: ReactNode;
  className?: string;
}

export const StaggerItem: FC<StaggerItemProps> = ({
  children,
  className = '',
}) => {
  const shouldReduceMotion = useReducedMotion();

  const variants: Variants = {
    hidden: shouldReduceMotion
      ? { opacity: 1, y: 0 }
      : { opacity: 0.01, y: 14 },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: shouldReduceMotion ? 0 : 0.48,
        ease: CALM_EASE,
      },
    },
  };

  return (
    <motion.div variants={variants} className={className}>
      {children}
    </motion.div>
  );
};

interface BotanicalSprigProps {
  className?: string;
}

export const BotanicalSprig: FC<BotanicalSprigProps> = ({
  className = '',
}) => {
  const shouldReduceMotion = useReducedMotion();

  return (
    <motion.svg
      viewBox="0 0 180 220"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.85, delay: 0.2, ease: CALM_EASE }}
      className={className}
    >
      <path
        d="M90 205C88 152 94 94 114 28"
        stroke="#556B2F"
        strokeOpacity="0.2"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
      <path
        d="M92 146C64 139 48 118 48 92C72 95 88 116 92 146Z"
        stroke="#556B2F"
        strokeOpacity="0.18"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path
        d="M96 112C125 106 144 85 145 58C119 61 102 82 96 112Z"
        stroke="#234936"
        strokeOpacity="0.16"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path
        d="M104 72C82 65 70 48 71 27C91 31 101 48 104 72Z"
        stroke="#556B2F"
        strokeOpacity="0.16"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </motion.svg>
  );
};
