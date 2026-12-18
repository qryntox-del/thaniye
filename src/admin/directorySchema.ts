import { markerId } from './mediaSchema';
import { SERVICES_DATA } from '../data/services';
import type { AvailabilityStatus, ConsultantProfile, ServiceId, ServiceItem } from '../types/consultation';

export const PROFILE_COLLECTION = 'thaniye_v3_profiles';
export const SERVICE_COLLECTION = 'thaniye_v3_service_content';
export const SERVICE_IDS = SERVICES_DATA.map(service => service.id);
export type PublicationStatus = 'draft' | 'published' | 'archived';
export interface ProfileFields {
  fullName: string;
  specialization: string;
  bio: string;
  qualificationsText: string;
  languagesText: string;
  serviceIds: ServiceId[];
  experienceYears: number | null;
  photoUrl: string;
  feeInr: number | null;
  durationMinutes: number | null;
  availabilityStatus: AvailabilityStatus;
  verified: boolean;
  publicationConsent: boolean;
  sortOrder: number;
  status: PublicationStatus;
}
export interface ProfileRecord extends ProfileFields { id: string; revision: number }
export interface ServiceFields { summary: string; focusAreasText: string }
export interface ServiceRecord extends ServiceFields { id: ServiceId; revision: number }

export function emptyProfile(): ProfileFields {
  return {
    fullName: '', specialization: '', bio: '', qualificationsText: '', languagesText: '',
    serviceIds: [], experienceYears: null, photoUrl: '', feeInr: null, durationMinutes: null,
    availabilityStatus: 'by-appointment', verified: false, publicationConsent: false,
    sortOrder: 0, status: 'draft',
  };
}

function lines(text: string): string[] {
  return text.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
}
function textField(value: unknown, min: number, max: number): value is string {
  return typeof value === 'string' && value.trim().length >= min && value.length <= max;
}
function integerRange(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
}
function optionalInteger(value: unknown, min: number, max: number): boolean {
  return value === null || integerRange(value, min, max);
}
export function isSafePhotoUrl(value: unknown): boolean {
  if (value === '') return true;
  if (typeof value === 'string' && markerId(value)) return true;
  if (typeof value !== 'string' || value.length > 1500) return false;
  try {
    const u = new URL(value);
    return u.protocol === 'https:' && u.hostname.length > 0 && !u.username && !u.password;
  } catch { return false; }
}
export function validateProfile(p: ProfileFields): string[] {
  const e: string[] = [];
  if (!textField(p.fullName, 2, 100)) e.push('Enter a real consultant name (2–100 characters).');
  if (!textField(p.specialization, 2, 140)) e.push('Enter a specialization (2–140 characters).');
  if (!textField(p.bio, 0, 1200)) e.push('Biography must be 1200 characters or fewer.');
  if (!textField(p.qualificationsText, 0, 1000)) e.push('Qualifications must be 1000 characters or fewer.');
  if (!textField(p.languagesText, 0, 300)) e.push('Languages must be 300 characters or fewer.');
  if (!Array.isArray(p.serviceIds) || p.serviceIds.length < 1 || p.serviceIds.length > 3 ||
    new Set(p.serviceIds).size !== p.serviceIds.length || p.serviceIds.some(id => !SERVICE_IDS.includes(id))) e.push('Choose at least one of the three approved service categories.');
  if (!optionalInteger(p.experienceYears, 0, 80)) e.push('Experience must be a whole number from 0 to 80, or blank.');
  if (!optionalInteger(p.feeInr, 0, 100000)) e.push('Fee must be a whole rupee amount from 0 to 100000, or blank.');
  if (!optionalInteger(p.durationMinutes, 5, 240)) e.push('Session duration must be 5–240 minutes, or blank.');
  if (!isSafePhotoUrl(p.photoUrl)) e.push('Select an approved photo or leave blank.');
  if (!['available', 'by-appointment', 'unavailable'].includes(p.availabilityStatus)) e.push('Select a valid availability status.');
  if (typeof p.verified !== 'boolean' || typeof p.publicationConsent !== 'boolean') e.push('Invalid verification or consent field.');
  if (!integerRange(p.sortOrder, 0, 9999)) e.push('Display order must be a whole number from 0 to 9999.');
  if (!['draft', 'published', 'archived'].includes(p.status)) e.push('Invalid publication status.');
  if (p.status === 'published') {
    if (!p.verified || !p.publicationConsent) e.push('Verify qualifications and confirm permission to publish before making a profile public.');
    if (!p.qualificationsText.trim()) e.push('Verified qualifications are required to publish.');
    if (!p.bio.trim()) e.push('Add an approved public biography before publishing.');
  }
  return e;
}

function pickProfile(data: Record<string, unknown>): ProfileFields {
  // Explicit whitelist: never forward unknown Firestore fields to public components.
  return {
    fullName: data.fullName as string,
    specialization: data.specialization as string,
    bio: data.bio as string,
    qualificationsText: data.qualificationsText as string,
    languagesText: data.languagesText as string,
    serviceIds: data.serviceIds as ServiceId[],
    experienceYears: data.experienceYears as number | null,
    photoUrl: data.photoUrl as string,
    feeInr: data.feeInr as number | null,
    durationMinutes: data.durationMinutes as number | null,
    availabilityStatus: data.availabilityStatus as AvailabilityStatus,
    verified: data.verified as boolean,
    publicationConsent: data.publicationConsent as boolean,
    sortOrder: data.sortOrder as number,
    status: data.status as PublicationStatus,
  };
}
export function parseProfile(id: string, data: unknown): ProfileRecord | null {
  if (!data || typeof data !== 'object') return null;
  const raw = data as Record<string, unknown>;
  const picked = pickProfile(raw);
  try {
    if (!integerRange(raw.revision, 1, 1000000000) || validateProfile(picked).length || (markerId(picked.photoUrl) !== null && markerId(picked.photoUrl) !== id)) return null;
    return { ...picked, id, revision: raw.revision };
  } catch { return null; }
}
export function publicProfile(record: ProfileRecord): ConsultantProfile | null {
  if (record.status !== 'published' || !record.verified || !record.publicationConsent || validateProfile(record).length) return null;
  return {
    id: record.id, fullName: record.fullName, specialization: record.specialization,
    bio: record.bio, serviceIds: record.serviceIds, qualifications: lines(record.qualificationsText),
    languages: lines(record.languagesText), experienceYears: record.experienceYears,
    photoUrl: record.photoUrl || null, photoRevision: record.revision, feeInr: record.feeInr, durationMinutes: record.durationMinutes,
    availabilityStatus: record.availabilityStatus, isActive: true, isVerified: true,
    sortOrder: record.sortOrder, whatsappNumber: null, // Only official Thaniye contact, not private numbers.
  };
}
export function validateService(fields: ServiceFields): string[] {
  if (!textField(fields.summary, 2, 350)) return ['Enter a public summary (2–350 characters).'];
  if (!textField(fields.focusAreasText, 2, 1800)) return ['Enter support topics, up to 1800 characters.'];
  const topics = lines(fields.focusAreasText);
  if (topics.length < 1 || topics.length > 15 || topics.some(topic => topic.length > 150)) return ['Use 1–15 topics, one per line, each 150 characters or fewer.'];
  return [];
}
export function parseService(id: string, data: unknown): ServiceRecord | null {
  if (!SERVICE_IDS.includes(id as ServiceId) || !data || typeof data !== 'object') return null;
  const raw = data as Record<string, unknown>;
  const fields = { summary: raw.summary as string, focusAreasText: raw.focusAreasText as string };
  if (!integerRange(raw.revision, 1, 1000000000) || validateService(fields).length) return null;
  return { ...fields, id: id as ServiceId, revision: raw.revision };
}
export function mergeServiceContent(records: ServiceRecord[]): ServiceItem[] {
  return SERVICES_DATA.map(service => {
    const record = records.find(item => item.id === service.id);
    return record ? { ...service, summary: record.summary, focusAreas: lines(record.focusAreasText) } : service;
  });
}
export function cleanProfile(fields: ProfileFields): ProfileFields {
  return {
    fullName: fields.fullName.trim(), specialization: fields.specialization.trim(),
    bio: fields.bio.trim(), qualificationsText: lines(fields.qualificationsText).join('\n'),
    languagesText: lines(fields.languagesText).join('\n'), serviceIds: [...fields.serviceIds],
    experienceYears: fields.experienceYears, photoUrl: fields.photoUrl.trim(), feeInr: fields.feeInr,
    durationMinutes: fields.durationMinutes, availabilityStatus: fields.availabilityStatus,
    verified: fields.verified, publicationConsent: fields.publicationConsent,
    sortOrder: fields.sortOrder, status: fields.status,
  };
}
