import type { ServiceId, ServiceItem } from '../types/consultation';

// Keep historic IDs readable without exposing duplicate categories to visitors.
export function getCanonicalServiceId(id: ServiceId): ServiceId {
  switch (id) {
    case 'family-relationships':
    case 'career-personal-growth':
    case 'peace-happiness': return 'mental-wellness';
    case 'health-lifestyle': return 'lifestyle-coaching';
    default: return id;
  }
}

export const SERVICES_DATA: ServiceItem[] = [
  {
    id: 'mental-wellness',
    code: '01',
    title: 'Mental Health Support',
    shortTag: 'Psychology and mental health professionals',
    summary: 'A space to talk about what you are going through, at your own pace.',
    description: 'Connect with an appropriately qualified mental health professional for guidance suited to your needs.',
    focusAreas: [
      'Stress and anxiety',
      'Overthinking and negative thought patterns',
      'Emotional wellbeing',
      'Relationships and family difficulties',
      'Work-related stress and burnout',
      'Sleep-related difficulties',
      'Self-confidence and personal development',
    ],
    scopeNote: 'Support within the professional’s qualifications and scope of practice. Not an emergency service.',
    iconName: 'BrainHeart',
  },
  {
    id: 'financial-advisory-support',
    code: '02',
    title: 'Financial Guidance',
    shortTag: 'Financial guidance professionals',
    summary: 'Understand your money habits and approach financial decisions with more clarity.',
    description: 'Explore your everyday financial priorities with guidance suited to your circumstances.',
    focusAreas: [
      'Personal financial planning',
      'Budget management',
      'Savings guidance',
      'Debt management education',
      'Financial goal setting',
      'Financial awareness',
    ],
    scopeNote: 'Financial education and guidance within professional qualifications; regulated advice requires the appropriate authorization.',
    iconName: 'Wallet',
  },
  {
    id: 'lifestyle-coaching',
    code: '03',
    title: 'Lifestyle Coaching',
    shortTag: 'Lifestyle and wellness coaches',
    summary: 'Build sustainable everyday habits that fit your life, without pressure.',
    description: 'Work with a wellness professional to establish realistic routines and healthy lifestyle choices.',
    focusAreas: [
      'Healthy lifestyle modifications',
      'Weight management guidance',
      'Sleep hygiene',
      'Stress management',
      'Healthy eating habits',
      'Physical activity',
      'Habit formation',
      'Lifestyle disease prevention and awareness',
    ],
    scopeNote: 'Guidance within professional qualifications; clinical needs may require referral to an appropriate healthcare professional.',
    iconName: 'Leaf',
  },
];
