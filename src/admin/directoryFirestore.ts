import { withDeadline } from '../integrations/publicRequest';
import { auth, db } from '../lib/firebase';
import {
  collection, doc, getDocFromServer, getDocsFromServer, query, where,
  runTransaction, serverTimestamp,
} from 'firebase/firestore';
import {
  PROFILE_COLLECTION, SERVICE_COLLECTION, SERVICE_IDS, cleanProfile, parseProfile,
  parseService, publicProfile, validateProfile, validateService, mergeServiceContent,
  type ProfileFields, type ProfileRecord, type ServiceFields, type ServiceRecord,
} from './directorySchema';
import { PHOTO_COLLECTION, photoMarker, markerId, validMedia, type PreparedMedia } from './mediaSchema';
import type { ServiceId } from '../types/consultation';

export async function requireAdmin() {
  const user = auth.currentUser;
  if (!user || user.isAnonymous) throw new Error('Please sign in with your administrator account.');
  const token = await user.getIdTokenResult();
  if (!['password','google.com'].includes(token.signInProvider ?? '') || auth.currentUser?.uid !== user.uid)
    throw new Error('Please sign in with your administrator account.');
  const role = await getDocFromServer(doc(db, 'admins', user.uid));
  if (!role.exists() || role.data().active !== true || auth.currentUser?.uid !== user.uid)
    throw new Error('This account is not an active administrator.');
  return user.uid;
}

export async function loadAdminDirectory() {
  const uid = await requireAdmin();
  const [ps, ss] = await Promise.all([
    getDocsFromServer(collection(db, PROFILE_COLLECTION)),
    getDocsFromServer(collection(db, SERVICE_COLLECTION)),
  ]);
  if (auth.currentUser?.uid !== uid) throw new Error('Admin session changed. Sign in again.');
  const profiles: ProfileRecord[] = [];
  const services: ServiceRecord[] = [];
  let invalidCount = 0;
  ps.forEach(d => { const item = parseProfile(d.id, d.data()); if (item) profiles.push(item); else invalidCount++; });
  ss.forEach(d => { const item = parseService(d.id, d.data()); if (item) services.push(item); else invalidCount++; });
  profiles.sort((a, b) => a.sortOrder - b.sortOrder || a.fullName.localeCompare(b.fullName));
  return { profiles, services, invalidCount };
}

export async function saveProfile(input: ProfileFields, id?: string, expectedRevision = 0, media?: PreparedMedia | null) {
  const uid = await requireAdmin();
  const fields = cleanProfile(input);
  const ref = id ? doc(db, PROFILE_COLLECTION, id) : doc(collection(db, PROFILE_COLLECTION));
  if (media) {
    if (!validMedia(media) || media.kind !== 'photo') throw new Error('Invalid photo.');
    fields.photoUrl = photoMarker(ref.id);
  } else if (media === null) fields.photoUrl = '';
  if (markerId(fields.photoUrl) && markerId(fields.photoUrl) !== ref.id) throw new Error('Invalid photo reference.');
  const errors = validateProfile(fields);
  if (errors.length) throw new Error(errors.join(' '));
  const photoRef = doc(db, PHOTO_COLLECTION, ref.id);
  await runTransaction(db, async tx => {
    const current = await tx.get(ref);
    if (auth.currentUser?.uid !== uid) throw new Error('Admin session changed.');
    if (id ? (!current.exists() || current.data().revision !== expectedRevision) : current.exists())
      throw new Error('This profile changed elsewhere. Refresh and review it before saving.');
    if (media) tx.set(photoRef,{kind:media.kind,data:media.data,bytes:media.bytes,updatedAt:serverTimestamp()});
    else if (media === null && current.exists() && markerId(current.data().photoUrl)) tx.delete(photoRef);
    tx.set(ref, { ...fields, revision: expectedRevision + 1, updatedAt: serverTimestamp() });
  });
  return ref.id;
}

export async function saveService(id: ServiceId, fields: ServiceFields, expectedRevision: number) {
  const uid = await requireAdmin();
  if (!SERVICE_IDS.includes(id)) throw new Error('Unknown service category.');
  const clean = { summary: fields.summary.trim(), focusAreasText: fields.focusAreasText.trim() };
  const errors = validateService(clean);
  if (errors.length) throw new Error(errors.join(' '));
  const ref = doc(db, SERVICE_COLLECTION, id);
  await runTransaction(db, async tx => {
    const current = await tx.get(ref);
    if (auth.currentUser?.uid !== uid) throw new Error('Admin session changed.');
    if (current.exists() ? current.data().revision !== expectedRevision : expectedRevision !== 0)
      throw new Error('Service content changed elsewhere. Refresh before saving.');
    tx.set(ref, { ...clean, revision: expectedRevision + 1, updatedAt: serverTimestamp() });
  });
}

export async function loadPublicDirectory() {
  // The query must match the Firestore rule's published-only condition.
  // A server fetch avoids showing a locally cached profile that was withdrawn.
  const [profileResult, serviceResult] = await Promise.allSettled([
    withDeadline(getDocsFromServer(query(collection(db, PROFILE_COLLECTION), where('status', '==', 'published')))),
    withDeadline(getDocsFromServer(collection(db, SERVICE_COLLECTION)), 4500),
  ]);
  const profiles = [];
  if (profileResult.status === 'fulfilled') {
    for (const d of profileResult.value.docs) {
      const record = parseProfile(d.id, d.data());
      const profile = record ? publicProfile(record) : null;
      if (profile) profiles.push(profile);
    }
  }
  const overrides: ServiceRecord[] = [];
  if (serviceResult.status === 'fulfilled') {
    for (const d of serviceResult.value.docs) {
      const record = parseService(d.id, d.data());
      if (record) overrides.push(record);
    }
  }
  return {
    consultants: profiles.sort((a, b) => a.sortOrder - b.sortOrder || a.fullName.localeCompare(b.fullName)),
    services: mergeServiceContent(overrides),
    status: profileResult.status === 'fulfilled' ? 'ready' as const : 'unavailable' as const,
  };
}

/** Delete the selected directory record and any owned uploaded photo together.
 * Revision checks guard against deleting a profile that another admin changed.
 * The audit contains only record ID, actor, timestamp and revision.
 */
export async function deleteProfile(record: import('./directorySchema').ProfileRecord) {
  const uid=await requireAdmin();
  const ref=doc(db,PROFILE_COLLECTION,record.id);
  const photo=doc(db,PHOTO_COLLECTION,record.id);
  const audit=doc(db,'thaniye_v5_admin_activity','profile_'+record.id);
  await runTransaction(db,async tx=>{
    const current=await tx.get(ref);
    const media=await tx.get(photo);
    if(auth.currentUser?.uid!==uid)throw new Error('Session ended.');
    if(!current.exists()||current.data().revision!==record.revision||current.data().status!==record.status)throw new Error('Profile changed. Refresh before deleting.');
    tx.delete(ref);
    if(media.exists())tx.delete(photo);
    tx.set(audit,{action:'profile_delete',target:record.id,actor:uid,at:serverTimestamp(),revision:record.revision});
  });
}
