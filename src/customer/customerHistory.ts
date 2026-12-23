import { collection, documentId, getDocsFromServer, limit, orderBy, query, startAfter, where, type QueryDocumentSnapshot } from 'firebase/firestore';
import { customerServices, isCustomerIdentity, CUSTOMERS, REQUESTS, parseCustomer, type CustomerProfile, type RequestStatus } from './customerStore';
import { withDeadline } from '../integrations/publicRequest';
import { SERVICES_DATA } from '../data/services';
import { requestDisplayReference } from './requestReference';

export const HISTORY_PAGE=40;
const PROFILE_PAGE=10;
export type HistoryItem={reference:string;service:string;createdAt:number|null;updatedAt:number|null;status:RequestStatus|'unknown'};
export type PhoneAccount={profile:CustomerProfile;createdAt:number|null;lastLoginAt:number|null};
export type HistoryScope='customer'|'admin';
export const historyStatus:Record<RequestStatus|'unknown',string>={
  awaiting_confirmation:'Awaiting WhatsApp confirmation',received:'Received',resolved:'Resolved',cancelled:'Cancelled',unknown:'Status unavailable',
};
export function dateMillis(value:unknown):number|null{
  try{const n=(value as {toMillis:()=>number}).toMillis();return Number.isFinite(n)?n:null;}catch{return null;}
}
export function historyDate(value:number|null){
  return value===null?'Date unavailable':new Intl.DateTimeFormat('en-IN',{dateStyle:'medium',timeStyle:'short'}).format(new Date(value));
}
function parseRequest(reference:string,data:Record<string,unknown>):HistoryItem{
  const service=SERVICES_DATA.find(s=>s.id===data.serviceId)?.title??'Support request';
  const status=typeof data.status==='string'&&Object.hasOwn(historyStatus,data.status)?data.status as RequestStatus:'unknown';
  return {reference:requestDisplayReference(reference,data),service,status,createdAt:dateMillis(data.createdAt),updatedAt:dateMillis(data.updatedAt)};
}
async function adminServices(){
  const {auth,db}=await import('../lib/firebase');
  const {requireAdmin}=await import('../admin/directoryFirestore');
  const admin=await withDeadline(requireAdmin(),12000);
  return {auth,db,admin};
}
// In the customer case the only identity used for the query is the signed-in
// authenticated Firebase UID. An entered mobile number is never an authorization.
export async function readRequestHistory(uid:string,scope:HistoryScope,cursor?:QueryDocumentSnapshot){
  const {auth,db,admin}=scope==='admin'?await adminServices():{...await customerServices(),admin:null};
  const identity=scope==='admin'?admin:uid;
  const user=auth.currentUser;
  if(!identity||!user||user.uid!==identity||(scope==='customer'&&!isCustomerIdentity(user)))throw new Error('Sign in again to view this history.');
  const base=collection(db,REQUESTS);
  // Equality + document ID ordering uses the ordinary field index. Sort loaded
  // pages by actual timestamps in the UI; no broad unfiltered list.
  const q=cursor?query(base,where('uid','==',uid),orderBy(documentId()),startAfter(cursor),limit(HISTORY_PAGE)):
    query(base,where('uid','==',uid),orderBy(documentId()),limit(HISTORY_PAGE));
  const snap=await withDeadline(getDocsFromServer(q),15000);
  if(auth.currentUser?.uid!==identity)throw new Error('Session changed.');
  return {items:snap.docs.filter(d=>d.data().uid===uid).map(d=>parseRequest(d.id,d.data())),cursor:snap.docs.at(-1),more:snap.size===HISTORY_PAGE};
}
// Administrator-only exact phone lookup. Matching unverified profiles
// remain separate; no claim is made that they belong to the same person.
export async function readPhoneAccounts(phone:string,cursor?:QueryDocumentSnapshot){
  const {auth,db,admin}=await adminServices();
  const base=collection(db,CUSTOMERS);
  const q=cursor?query(base,where('phone','==',phone),orderBy(documentId()),startAfter(cursor),limit(PROFILE_PAGE)):
    query(base,where('phone','==',phone),orderBy(documentId()),limit(PROFILE_PAGE));
  const snap=await withDeadline(getDocsFromServer(q),15000);
  if(auth.currentUser?.uid!==admin)throw new Error('Admin session changed.');
  const items:PhoneAccount[]=[];
  snap.docs.forEach(d=>{
    const data=d.data();
    const profile=parseCustomer(d.id,data);
    if(profile&&profile.phone===phone)items.push({profile,createdAt:dateMillis(data.createdAt),lastLoginAt:dateMillis(data.lastLoginAt)});
  });
  return {items,cursor:snap.docs.at(-1),more:snap.size===PROFILE_PAGE};
}
