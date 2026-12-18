import { collection, doc, getDocFromServer, getDocsFromServer, limit, orderBy, query, runTransaction, serverTimestamp, Timestamp, where } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { requireAdmin } from './directoryFirestore';
import { AUDIT_COLLECTION, CONTACT_COLLECTION, DEFAULT_NUMBER, ENQUIRY_COLLECTION, CATEGORIES, STATUSES, type Category, type DateRange, type EnquiryRecord, type EnquiryStatus } from './dashboardModel';

export async function getContactSettings(){
  const d=await getDocFromServer(doc(db,CONTACT_COLLECTION,'public'));
  if(!d.exists())return {number:DEFAULT_NUMBER,revision:0};
  const v=d.data();
  if(typeof v.number!=='string'||!/^[1-9]\d{7,14}$/.test(v.number)||!Number.isInteger(v.revision)||v.revision<1)throw new Error('Invalid saved contact settings.');
  return {number:v.number,revision:v.revision as number};
}
export async function saveContactSettings(number:string,revision:number){
  const uid=await requireAdmin();
  if(!/^[1-9]\d{7,14}$/.test(number))throw new Error('Enter a valid international number.');
  const ref=doc(db,CONTACT_COLLECTION,'public');
  const audit=doc(db,AUDIT_COLLECTION,'contact_'+(revision+1));
  await runTransaction(db,async tx=>{
    const current=await tx.get(ref);
    if(auth.currentUser?.uid!==uid)throw new Error('Session ended.');
    if(current.exists()?current.data().revision!==revision:revision!==0)throw new Error('Contact changed elsewhere. Reload before saving.');
    tx.set(ref,{number,revision:revision+1,updatedAt:serverTimestamp()});
    tx.set(audit,{action:'contact_update',target:'public',actor:uid,at:serverTimestamp(),revision:revision+1});
  });
}
function parseEnquiry(id:string,v:Record<string,unknown>):EnquiryRecord|null{
  if(!CATEGORIES.some(([c])=>c===v.category)||!STATUSES.includes(v.status as EnquiryStatus)||!(v.receivedAt instanceof Timestamp)||!Number.isInteger(v.revision))return null;
  return {id,category:v.category as Category,status:v.status as EnquiryStatus,receivedAt:v.receivedAt.toMillis(),revision:v.revision as number};
}
export async function loadEnquiries(range:DateRange){
  const uid=await requireAdmin();
  const snap=await getDocsFromServer(query(collection(db,ENQUIRY_COLLECTION),where('receivedAt','>=',Timestamp.fromMillis(range.start)),where('receivedAt','<',Timestamp.fromMillis(range.end)),orderBy('receivedAt','desc'),limit(1001)));
  if(auth.currentUser?.uid!==uid)throw new Error('Session ended.');
  const records=snap.docs.slice(0,1000).map(d=>parseEnquiry(d.id,d.data())).filter((v):v is EnquiryRecord=>!!v);
  return {records,partial:snap.size>1000||records.length!==Math.min(snap.size,1000)};
}
export async function createEnquiry(category:Category,receivedAt:number){
  const uid=await requireAdmin();
  if(!CATEGORIES.some(([c])=>c===category)||!Number.isFinite(receivedAt)||receivedAt>Date.now()||receivedAt<Date.UTC(2020,0,1))throw new Error('Choose a valid category and past or present receipt time.');
  const ref=doc(collection(db,ENQUIRY_COLLECTION));
  await runTransaction(db,async tx=>{
    if(auth.currentUser?.uid!==uid)throw new Error('Session ended.');
    tx.set(ref,{category,status:'new',receivedAt:Timestamp.fromMillis(receivedAt),createdBy:uid,revision:1,updatedAt:serverTimestamp()});
  });
}
export async function updateEnquiry(record:EnquiryRecord,status:EnquiryStatus){
  const uid=await requireAdmin();
  if(!STATUSES.includes(status))throw new Error('Invalid status.');
  const ref=doc(db,ENQUIRY_COLLECTION,record.id);
  await runTransaction(db,async tx=>{
    const current=await tx.get(ref);
    if(auth.currentUser?.uid!==uid)throw new Error('Session ended.');
    if(!current.exists()||current.data().revision!==record.revision)throw new Error('Enquiry changed. Refresh first.');
    tx.update(ref,{status,revision:record.revision+1,updatedAt:serverTimestamp()});
  });
}

/** Permanently remove an incorrect or unwanted enquiry from the register. */
export async function deleteEnquiry(record:EnquiryRecord){
  const uid=await requireAdmin();
  const ref=doc(db,ENQUIRY_COLLECTION,record.id);
  const audit=doc(db,AUDIT_COLLECTION,'enquiry_'+record.id);
  await runTransaction(db,async tx=>{
    const current=await tx.get(ref);
    if(auth.currentUser?.uid!==uid)throw new Error('Session ended.');
    if(!current.exists()||current.data().revision!==record.revision)throw new Error('Enquiry changed. Refresh before deleting.');
    tx.delete(ref);
    tx.set(audit,{action:'enquiry_delete',target:record.id,actor:uid,at:serverTimestamp(),revision:record.revision});
  });
}
