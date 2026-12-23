import type { FC, ReactNode } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

export const CALM_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

// Preserve the layout wrappers and props, but render content immediately.
// Avoid starting many reveal animations at once during startup.
interface RevealProps {
  children: ReactNode;
  delay?: number;
  yOffset?: number;
  className?: string;
}
export const Reveal: FC<RevealProps> = ({ children, className = '' }) =>
  <div className={className}>{children}</div>;

interface ImageRevealProps {
  children: ReactNode;
  delay?: number;
  className?: string;
}
export const ImageReveal: FC<ImageRevealProps> = ({ children, className = '' }) =>
  <div className={className}>{children}</div>;

interface StaggerContainerProps {
  children: ReactNode;
  className?: string;
  staggerDelay?: number;
}
export const StaggerContainer: FC<StaggerContainerProps> = ({ children, className = '' }) =>
  <div className={className}>{children}</div>;

interface StaggerItemProps {
  children: ReactNode;
  className?: string;
}
export const StaggerItem: FC<StaggerItemProps> = ({ children, className = '' }) =>
  <div className={className}>{children}</div>;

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
