import { collection, doc, getDocFromServer, getDocsFromServer, limit, query, where, runTransaction, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { requireAdmin } from './directoryFirestore';
import { GALLERY_COLLECTION, ASSET_COLLECTION, SITE_COLLECTION, PHOTO_COLLECTION, DEFAULT_SITE, validMedia, parseGallery, validateGallery, validateSite,
  type PreparedMedia, type GalleryFields, type GalleryRecord, type SiteContent } from './mediaSchema';

export async function readAsset(collectionName: typeof PHOTO_COLLECTION | typeof ASSET_COLLECTION, id: string): Promise<PreparedMedia> {
  const snapshot = await getDocFromServer(doc(db,collectionName,id));
  const data = snapshot.data();
  if (!snapshot.exists() || !validMedia(data)) throw new Error('File not available.');
  return {kind:data.kind,data:data.data,bytes:data.bytes};
}
export async function listGallery(admin = false) {
  if (admin) await requireAdmin();
  const ref=collection(db,GALLERY_COLLECTION);
  const snap = await getDocsFromServer(admin?ref:query(ref,where('status','==','published'),limit(24)));
  return snap.docs.map(d=>parseGallery(d.id,d.data())).filter((v):v is GalleryRecord=>!!v && (admin || (v.status==='published' && v.consent))).sort((a,b)=>b.updatedMillis-a.updatedMillis);
}
export async function saveGallery(fields: GalleryFields, media: PreparedMedia|null, existing?: GalleryRecord) {
  const uid = await requireAdmin();
  const f: GalleryFields={title:fields.title.trim(),caption:fields.caption.trim(),kind:fields.kind,status:fields.status,consent:fields.consent};
  const error=validateGallery(f); if(error) throw new Error(error);
  if (media && (!validMedia(media)||media.kind!==f.kind)) throw new Error('Choose a valid file.');
  if (!existing && !media) throw new Error('Select a file first.');
  if (existing && f.kind!==existing.kind) throw new Error('Create a new item to change the file type.');
  const ref=existing?doc(db,GALLERY_COLLECTION,existing.id):doc(collection(db,GALLERY_COLLECTION));
  const assetRef=doc(db,ASSET_COLLECTION,ref.id);
  await runTransaction(db,async tx=>{
    const current=await tx.get(ref);
    if(auth.currentUser?.uid!==uid) throw new Error('Session ended. Sign in again.');
    if(existing ? !current.exists()||current.data().revision!==existing.revision : current.exists()) throw new Error('Item changed elsewhere. Refresh and try again.');
    if(media) tx.set(assetRef,{kind:media.kind,data:media.data,bytes:media.bytes,updatedAt:serverTimestamp()});
    tx.set(ref,{...f,revision:(existing?.revision??0)+1,updatedAt:serverTimestamp()});
  });
}
export async function getSiteContent() {
  const snap=await getDocFromServer(doc(db,SITE_COLLECTION,'public'));
  if(!snap.exists()) return {content:DEFAULT_SITE,revision:0};
  const data=snap.data();
  const content={heroText:data.heroText,aboutText:data.aboutText,vision:data.vision,mission:data.mission};
  if(!validateSite(content)||!Number.isInteger(data.revision)||data.revision<1) throw new Error('Website content is invalid.');
  return {content,revision:data.revision as number};
}
export async function saveSiteContent(content:SiteContent,revision:number) {
  const uid=await requireAdmin();
  const fields={heroText:content.heroText.trim(),aboutText:content.aboutText.trim(),vision:content.vision.trim(),mission:content.mission.trim()};
  if(!validateSite(fields)) throw new Error('Complete each field within its length limit.');
  const ref=doc(db,SITE_COLLECTION,'public');
  await runTransaction(db,async tx=>{
    const current=await tx.get(ref);
    if(auth.currentUser?.uid!==uid) throw new Error('Session ended.');
    if(current.exists()?current.data().revision!==revision:revision!==0) throw new Error('Website content changed. Reload before saving.');
    tx.set(ref,{...fields,revision:revision+1,updatedAt:serverTimestamp()});
  });
}

export async function deleteGallery(record: GalleryRecord){
  const uid=await requireAdmin();
  const ref=doc(db,GALLERY_COLLECTION,record.id),asset=doc(db,ASSET_COLLECTION,record.id);
  const audit=doc(db,'thaniye_v5_admin_activity','gallery_'+record.id);
  await runTransaction(db,async tx=>{
    const current=await tx.get(ref);
    const file=await tx.get(asset);
    if(auth.currentUser?.uid!==uid)throw new Error('Session ended.');
    if(!current.exists()||current.data().revision!==record.revision||current.data().status!==record.status)throw new Error('Gallery item changed. Refresh before deleting.');
    tx.delete(ref);if(file.exists())tx.delete(asset);
    tx.set(audit,{action:'gallery_delete',target:record.id,actor:uid,at:serverTimestamp(),revision:record.revision});
  });
}
