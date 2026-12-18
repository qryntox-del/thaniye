import type { FC } from 'react';
import {
  Compass,
  HeartHandshake,
  Leaf,
  Sparkles,
  Sun,
  Users,
  Wallet,
} from 'lucide-react';
import type { ServiceItem } from '../../types/consultation';

interface ServiceIconProps {
  name: ServiceItem['iconName'];
  className?: string;
}

const ICON_MAP = {
  BrainHeart: HeartHandshake,
  Users,
  Compass,
  Leaf,
  Sun,
  Sparkles,
  Wallet,
} as const;

export const ServiceIcon: FC<ServiceIconProps> = ({
  name,
  className = 'h-5 w-5',
}) => {
  const Icon = ICON_MAP[name];
  return <Icon className={className} aria-hidden="true" strokeWidth={1.65} />;
};
