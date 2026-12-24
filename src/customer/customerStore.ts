import { getApps, initializeApp } from 'firebase/app';
import { initializeAuth, browserLocalPersistence, indexedDBLocalPersistence, browserSessionPersistence, inMemoryPersistence, setPersistence, type Auth, type User } from 'firebase/auth';
import { getFirestore, doc, getDocFromServer, serverTimestamp, collection, setDoc, writeBatch, updateDoc } from 'firebase/firestore';
import { configureAppCheck } from '../lib/firebaseAppCheck';
import { firebaseConfig } from '../lib/firebaseConfig';
import type { ServiceId } from '../types/consultation';
import {customerPersistenceOrder,storageUsable,setRememberDevice,setSessionOnlyDevice,markReturningDevice} from './rememberDevice';
import {allocateCareReference,displayCareId} from './careReference';
import {runReferenceTransaction} from './referenceTransaction';
import {indexedStorageUsable,isDurable,selectSessionMode,type SessionMode} from './sessionPersistence';

export const CUSTOMERS = 'thaniye_customers';
export const REQUESTS = 'thaniye_support_requests';
export const REMOVED_CUSTOMERS = 'thaniye_removed_customers';
export type Gender = 'male' | 'female' | 'prefer-not-to-say';
export const genderLabels: Record<Gender, string> = { male: 'Male', female: 'Female', 'prefer-not-to-say': 'Prefer not to say' };
export type CustomerProfile = { uid: string; careId: string; name: string; phone: string; gender: Gender; email?: string };
export type RequestStatus = 'awaiting_confirmation' | 'received' | 'resolved' | 'cancelled';

function timed<T>(work:Promise<T>,ms:number,message:string):Promise<T>{
  return new Promise((resolve,reject)=>{
    const timer=window.setTimeout(()=>reject(new Error(message)),ms);
    work.then(value=>{clearTimeout(timer);resolve(value);},error=>{clearTimeout(timer);reject(error);});
  });
}
let connection: ReturnType<typeof connect> | undefined;
async function connect() {
  if (!import.meta.env.VITE_FIREBASE_API_KEY || !import.meta.env.VITE_FIREBASE_PROJECT_ID) throw new Error('Firebase is not configured.');
  // Use the already loaded configuration rather than fetching a delayed,
  // deployment-specific Firebase module during the customer's sign-in.
  const app = getApps().find(a => a.name === 'thaniye-customer-v8') ?? initializeApp(firebaseConfig, 'thaniye-customer-v8');
  configureAppCheck(app);
  // Keep the named customer app separate from memory-only administrator auth.
  // Restore Firebase-managed local credentials even if the optional preference
  // marker was lost. Explicit shared-device selection is still session-only.
  const persistence=customerPersistenceOrder(browserLocalPersistence,indexedDBLocalPersistence,browserSessionPersistence,inMemoryPersistence);
  const auth = initializeAuth(app, { persistence });
  return { auth, db: getFirestore(app) };
}
export function customerServices() {
  if (!connection) connection = timed(connect(), 10000, 'Could not connect to Thaniye. Check your connection and retry.').catch(error => { connection = undefined; throw error; });
  return connection;
}
const persistenceByMode = {local:browserLocalPersistence,indexed:indexedDBLocalPersistence,session:browserSessionPersistence,memory:inMemoryPersistence};
export async function chooseCustomerPersistence(auth:Auth,remember:boolean,allowTemporary=true):Promise<SessionMode|null>{
  const uid=auth.currentUser?.uid;
  const chosen=await selectSessionMode({
    remember,allowTemporary,
    available:mode=>mode==='local'?storageUsable('localStorage'):mode==='indexed'?indexedStorageUsable():mode==='session'?storageUsable('sessionStorage'):true,
    apply:async mode=>{
      if(auth.currentUser?.uid!==uid)throw new Error('Session changed. Please try again.');
      await setPersistence(auth,persistenceByMode[mode]);
    },
  });
  if(auth.currentUser?.uid!==uid)throw new Error('Session changed. Please try again.');
  return chosen;
}
export function rememberVerifiedProfile(mode:SessionMode|null):void {
  // A missing durable mode is not evidence that a restored account was lost.
  // Do not claim persistence that the browser did not actually permit.
  if(isDurable(mode))setRememberDevice();
  else if(mode!==null)setSessionOnlyDevice();
  markReturningDevice();
}
export async function keepCustomerSignedIn(uid:string):Promise<boolean>{
  const {auth}=await customerServices();
  await auth.authStateReady();
  const user=auth.currentUser;
  if(!user||user.uid!==uid||!isCustomerIdentity(user))throw new Error('Sign in to your own account first.');
  // If durable storage is unavailable, retain the active session rather than
  // downgrade it or unnecessarily sign the customer out.
  const mode=await chooseCustomerPersistence(auth,true,false);
  if(auth.currentUser?.uid!==uid)throw new Error('Session changed. Please try again.');
  if(mode===null)return false;
  rememberVerifiedProfile(mode);
  return isDurable(mode);
}
// Legacy anonymous users can still see their own records and link an email.
export function isEmailCustomer(user:User|null|undefined):boolean {
  return !!user&&!user.isAnonymous&&user.providerData.some(p=>p.providerId==='password'||p.providerId==='google.com');
}
export function isPasswordCustomer(user:User|null|undefined):boolean {
  return !!user&&!user.isAnonymous&&user.providerData.some(p=>p.providerId==='password');
}
export function isCustomerIdentity(user:User|null|undefined):boolean {
  return !!user&&(user.isAnonymous||(isEmailCustomer(user)&&user.emailVerified&&!!user.email));
}
export function normalizePhone(raw: string) {
  const value = raw.trim().replace(/[\s()-]/g, '');
  const normalized = /^[6-9]\d{9}$/.test(value) ? '+91' + value : value;
  if (!/^\+[1-9]\d{7,14}$/.test(normalized)) throw new Error('Enter a valid mobile number, including the country code if outside India.');
  return normalized;
}
export function parseCustomer(uid: string, data: Record<string, unknown>): CustomerProfile | null {
  if (data.uid !== uid || data.careId !== 'TH-' + uid || typeof data.name !== 'string' ||
    typeof data.phone !== 'string' || typeof data.gender !== 'string' || !Object.hasOwn(genderLabels, data.gender)) return null;
  return { uid, careId: displayCareId(uid,data), name: data.name, phone: data.phone, gender: data.gender as Gender, ...(typeof data.email==='string'?{email:data.email}:{}) };
}
export async function readCustomer(user: User) {
  if (!isCustomerIdentity(user)) throw new Error('A private customer session is required.');
  const { db, auth } = await customerServices();
  const snap = await timed(getDocFromServer(doc(db, CUSTOMERS, user.uid)), 12000, 'Your saved profile could not be loaded in time. Please retry your connection.');
  if (auth.currentUser?.uid !== user.uid) throw new Error('Session changed.');
  if (!snap.exists()) return null;
  const profile = parseCustomer(user.uid, snap.data());
  if (!profile || snap.data().consentVersion !== 'customer-v2') throw new Error('Customer profile needs administrator review.');
  // Copy only Firebase-authenticated, verified email to the private profile.
  // No password or credential is stored in Firestore or custom browser storage.
  if(!user.isAnonymous&&user.emailVerified&&user.email&&profile.email!==user.email){
    if(auth.currentUser?.uid!==user.uid)throw new Error('Session changed.');
    await timed(updateDoc(doc(db,CUSTOMERS,user.uid),{email:user.email,lastLoginAt:serverTimestamp()}),12000,'The database did not confirm the save. Check your connection and Firestore rules, then retry with the same details.');
    if(auth.currentUser?.uid!==user.uid)throw new Error('Session changed.');
    return {...profile,email:user.email};
  }
  return profile;
}
export async function saveCustomer(nameInput: string, phoneInput: string, gender: Gender, onStage: (stage:string)=>void = ()=>{}, remember=false): Promise<{user:User;profile:CustomerProfile;sessionMode:SessionMode|null}> {
  const name = nameInput.trim();
  const phone=normalizePhone(phoneInput);
  if (!name || name.length > 80 || !Object.hasOwn(genderLabels, gender)) throw new Error('Check your name, mobile and gender.');
  onStage('Connecting to Thaniye…');
  const {auth,db}=await timed(customerServices(),10000,'Could not connect to Firebase. Check your internet connection and configuration, then retry.');
  await timed(auth.authStateReady(),10000,'The authentication service did not respond. Check the connection and retry.');
  const user=auth.currentUser;
  if(!user||!isEmailCustomer(user)||!user.emailVerified||!user.email)throw new Error('Verify your email before completing your profile.');
  await user.getIdToken(true);
  if(auth.currentUser?.uid!==user.uid)throw new Error('Session changed.');
  const verifiedEmail=user.email;
  onStage('Saving your details…');
  const profile = await timed(runReferenceTransaction(db, async (transaction,observe) => {
    const ref = doc(db, CUSTOMERS, user.uid);
    const old = await transaction.get(ref);
    if(auth.currentUser?.uid!==user.uid)throw new Error('Session changed. Please try again.');
    if (old.exists()) {
      const previous=parseCustomer(user.uid,old.data());
      if(!previous||previous.name!==name||previous.phone!==phone||previous.gender!==gender)throw new Error('Sign out to use different personal details.');
      transaction.update(ref,{email:verifiedEmail,lastLoginAt:serverTimestamp()});
      return {...previous,email:verifiedEmail};
    }
    const fields=await allocateCareReference(db,transaction,user.uid,name,new Date(),observe);
    if(auth.currentUser?.uid!==user.uid)throw new Error('Session changed. Please try again.');
    transaction.set(ref,{
      uid:user.uid, name, gender, phone, email:verifiedEmail, careId:'TH-'+user.uid,
      ...fields, consentVersion:'customer-v2',lastLoginAt:serverTimestamp(),createdAt:serverTimestamp()
    });
    return {uid:user.uid,name,gender,phone,email:verifiedEmail,careId:fields.publicReference} satisfies CustomerProfile;
  }),20000,'The database did not confirm the save. Check your connection and Firestore rules, then retry with the same details.');
  if(auth.currentUser?.uid!==user.uid)throw new Error('Session changed. Please try again.');
  // Existing credentials must not be replaced or downgraded merely because
  // an optional durable store is temporarily unavailable.
  // The transaction is already committed. Optional device storage must
  // never block opening a successfully saved dashboard. Retain the current
  // authenticated session if storage becomes unavailable.
  let mode:SessionMode|null=null;
  try{mode=await chooseCustomerPersistence(auth,remember,!remember);}
  catch(error){if(auth.currentUser?.uid!==user.uid)throw error;}
  if(auth.currentUser?.uid!==user.uid)throw new Error('Session changed. Please try again.');
  rememberVerifiedProfile(mode);
  return {user,profile,sessionMode:mode};
}
export async function createSupportRequest(profile: CustomerProfile, serviceId: ServiceId, consultantId: string | null, requirement: string, requestId?: string) {
  const { db, auth } = await customerServices();
  if (auth.currentUser?.uid !== profile.uid || !isCustomerIdentity(auth.currentUser)) throw new Error('Please log in again.');
  const ref = requestId ? doc(db, REQUESTS, requestId) : doc(collection(db, REQUESTS));
  const data = { uid: profile.uid, serviceId, consultantId, requirement: requirement.trim(),
    status: 'awaiting_confirmation', consentVersion: 'support-v3', createdAt: serverTimestamp(), updatedAt: serverTimestamp() };
  // Enable ONLY after compatibility rules have passed staging tests.
  if (import.meta.env.VITE_FIREBASE_REQUEST_GUARD === 'true') {
    const batch = writeBatch(db);
    batch.set(ref, data);
    batch.set(doc(db, 'thaniye_request_guards', profile.uid), { requestId: ref.id, lastRequestAt: serverTimestamp() });
    try { await batch.commit(); }
    catch (error) {
      if ((error as {code?: string})?.code === 'permission-denied') {
        throw new Error('Request could not be saved. If you recently submitted, wait 30 seconds and retry; contact Thaniye if this persists.');
      }
      throw error;
    }
  } else {
    await setDoc(ref, data);
  }
  return ref.id;
}
export function customerError(error: unknown) {
  if(error instanceof Error && /failed to fetch dynamically imported module|error loading dynamically imported module|importing a module script failed|failed to load module script|unable to preload css/i.test(error.message)){
    return 'Some website files could not load. Refresh Thaniye and try again. Your saved profile is not deleted.';
  }
  const code = (error as {code?: string})?.code;
  const messages: Record<string,string> = {
    'auth/too-many-requests': 'Too many attempts. Please try again later.',
    'auth/operation-not-allowed': 'Firebase Anonymous sign-in is disabled. Enable it in Authentication > Sign-in method.',
    'auth/admin-restricted-operation': 'Firebase is blocking anonymous sign-in. Enable Anonymous in Authentication > Sign-in method.',
    'auth/network-request-failed': 'Check your internet connection and try again.',
    'permission-denied': 'Firestore denied access to customer records. In the same Firebase project, review and publish the V8 customer security rules.',
    'unavailable': 'Cannot reach Thaniye right now. Please check your connection.',
  };
  return (code && messages[code]) || (code ? 'Unable to complete the request (' + code + '). Please try again.' : error instanceof Error ? error.message : 'Something went wrong. Please try again.');
}
