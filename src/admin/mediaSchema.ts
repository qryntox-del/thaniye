export const PHOTO_COLLECTION = 'thaniye_v4_profile_photos';
export const GALLERY_COLLECTION = 'thaniye_v4_gallery';
export const ASSET_COLLECTION = 'thaniye_v4_gallery_assets';
export const SITE_COLLECTION = 'thaniye_v4_site_content';
export const PHOTO_PREFIX = 'thaniye-photo:';
export const PHOTO_MAX = 200 * 1024;
export const PDF_MAX = 400 * 1024;
export const PHOTO_ENCODED_MAX = Math.ceil(PHOTO_MAX / 3) * 4;
export const PDF_ENCODED_MAX = Math.ceil(PDF_MAX / 3) * 4;
export type MediaKind = 'photo' | 'pdf';
export type Publication = 'draft' | 'published' | 'archived';
export interface PreparedMedia { kind: MediaKind; data: string; bytes: number }
export interface GalleryFields { title: string; caption: string; kind: MediaKind; status: Publication; consent: boolean }
export interface GalleryRecord extends GalleryFields { id: string; revision: number; updatedMillis: number }
export interface SiteContent { heroText: string; aboutText: string; vision: string; mission: string }
export const DEFAULT_SITE: SiteContent = {
  heroText: 'Online support for your mental wellbeing, financial awareness and everyday lifestyle.',
  aboutText: 'Thaniye is an integrated wellbeing and professional support platform, helping people navigate emotional, psychological, financial and lifestyle challenges through accessible online consultations.',
  vision: 'To become a trusted, accessible platform for holistic personal wellbeing and professional support.',
  mission: 'Make professional guidance approachable, support emotional wellbeing, encourage healthy lifestyles, build financial awareness and connect people with qualified professionals.',
};
export const photoMarker = (id: string) => PHOTO_PREFIX + id;
export function markerId(value: string | null | undefined) {
  const id = value?.startsWith(PHOTO_PREFIX) ? value.slice(PHOTO_PREFIX.length) : '';
  return /^[A-Za-z0-9_-]{1,128}$/.test(id) ? id : null;
}
export function validMedia(value: unknown): value is PreparedMedia {
  if (!value || typeof value !== 'object') return false;
  const m = value as PreparedMedia;
  if (m.kind !== 'photo' && m.kind !== 'pdf') return false;
  if (typeof m.data !== 'string' || !Number.isInteger(m.bytes) || m.bytes < 1 || m.bytes > (m.kind === 'photo' ? PHOTO_MAX : PDF_MAX) ||
      m.data.length !== Math.ceil(m.bytes / 3) * 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(m.data)) return false;
  try {
    const start = atob(m.data.slice(0,12));
    return m.kind === 'photo' ? start.charCodeAt(0) === 255 && start.charCodeAt(1) === 216 && start.charCodeAt(2) === 255 : start.startsWith('%PDF-');
  } catch { return false; }
}
export function mediaDataUrl(media: PreparedMedia) {
  if (!validMedia(media) || media.kind !== 'photo') throw new Error('Invalid image.');
  return 'data:image/jpeg;base64,' + media.data;
}
function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve,reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read this file.'));
    reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
    reader.readAsDataURL(blob);
  });
}
export async function preparePhoto(file: File): Promise<PreparedMedia> {
  if (!['image/jpeg','image/png','image/webp'].includes(file.type)) throw new Error('Choose a JPG, PNG or WebP photo. Convert HEIC photos to JPG first.');
  if (file.size > 12*1024*1024) throw new Error('Choose a photo under 12 MB.');
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    if (!image.naturalWidth || !image.naturalHeight || image.naturalWidth * image.naturalHeight > 40_000_000) throw new Error('Choose a smaller photo.');
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Image compression unavailable in this browser.');
    let maxSide = 1000;
    for (let attempt = 0; attempt < 7; attempt++) {
      const scale = Math.min(1,maxSide/Math.max(image.naturalWidth,image.naturalHeight));
      canvas.width = Math.max(1,Math.round(image.naturalWidth*scale));
      canvas.height = Math.max(1,Math.round(image.naturalHeight*scale));
      ctx.fillStyle='#ffffff'; ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(image,0,0,canvas.width,canvas.height);
      const blob = await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/jpeg',Math.max(.48,.86-attempt*.06)));
      if (blob && blob.size <= PHOTO_MAX) {
        const media: PreparedMedia = {kind:'photo',data:await blobToBase64(blob),bytes:blob.size};
        if (validMedia(media)) return media;
      }
      maxSide = Math.round(maxSide*.80);
    }
    throw new Error('Photo could not be compressed. Choose a smaller image.');
  } finally { URL.revokeObjectURL(url); }
}
export async function preparePdf(file: File): Promise<PreparedMedia> {
  if (file.size > PDF_MAX || file.size < 5) throw new Error('PDF must be 400 KB or smaller.');
  if (await file.slice(0,5).text() !== '%PDF-') throw new Error('Choose a valid PDF document.');
  const media: PreparedMedia = {kind:'pdf',data:await blobToBase64(file),bytes:file.size};
  if (!validMedia(media)) throw new Error('Invalid PDF file.');
  return media;
}
export function validateGallery(fields: GalleryFields) {
  if (typeof fields.title !== 'string' || fields.title.trim().length < 2 || fields.title.length > 100 ||
      typeof fields.caption !== 'string' || fields.caption.length > 500 ||
      !['photo','pdf'].includes(fields.kind) || !['draft','published','archived'].includes(fields.status) ||
      typeof fields.consent !== 'boolean') return 'Check the title, description and file type.';
  if (fields.status === 'published' && !fields.consent) return 'Confirm approval for public sharing before publishing.';
  return '';
}
export function parseGallery(id: string, value: unknown): GalleryRecord | null {
  if (!value || typeof value !== 'object') return null;
  const r = value as GalleryRecord & {updatedAt?: {toMillis(): number}};
  const fields: GalleryFields = {title:r.title,caption:r.caption,kind:r.kind,status:r.status,consent:r.consent};
  if (validateGallery(fields) || !Number.isInteger(r.revision) || r.revision<1) return null;
  return {...fields,id,revision:r.revision,updatedMillis:r.updatedAt?.toMillis?.() ?? 0};
}
export function validateSite(fields: SiteContent) {
  return [fields.heroText,fields.aboutText,fields.vision,fields.mission].every((text,i)=>
    typeof text==='string' && text.trim().length>=5 && text.length<=[220,700,350,500][i]);
}
