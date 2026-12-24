import { doc, collection, serverTimestamp, getDocFromServer, onSnapshot, Timestamp } from 'firebase/firestore';
import { customerServices, isCustomerIdentity, REQUESTS, type CustomerProfile } from './customerStore';
import { referenceDay,referenceInitials,formatRequestReference,REFERENCE_COUNTERS } from './requestReference';
import type { ServiceId } from '../types/consultation';
import { runReferenceTransaction } from './referenceTransaction';
import { guardCooldownUntil, SupportRequestCooldownError } from './requestCooldown';
import { withDeadline } from '../integrations/publicRequest';

const GUARDS = 'thaniye_request_guards';
function untilFromTimestamp(value: unknown): number {
  return value instanceof Timestamp ? guardCooldownUntil(value.toMillis()) : 0;
}

// Only subscribe to this authenticated customer's own guard; no browser storage.
// Ignore cached/optimistic writes: a countdown is a UI hint, not authorization.
export function watchSupportRequestCooldown(uid:string, onUpdate:(until:number)=>void):()=>void {
  let closed=false;
  let unsubscribe:(()=>void)|undefined;
  void customerServices().then(({auth,db})=>{
    if(closed||auth.currentUser?.uid!==uid||!isCustomerIdentity(auth.currentUser))return;
    unsubscribe=onSnapshot(doc(db,GUARDS,uid),{includeMetadataChanges:true},snapshot=>{
      if(closed||auth.currentUser?.uid!==uid||!isCustomerIdentity(auth.currentUser))return;
      if(snapshot.metadata.fromCache||snapshot.metadata.hasPendingWrites)return;
      onUpdate(untilFromTimestamp(snapshot.data()?.lastRequestAt));
    },()=>{/* Server still enforces cooldown. Continue normal error handling. */});
  }).catch(()=>{/* A hint failure must not block the support form. */});
  return ()=>{closed=true;unsubscribe?.();};
}


// One transaction allocates the next counter AND creates the private request.
// Firestore retries a concurrent counter change, so serials cannot collide.
// Use the customer's real authenticated session; never use the public reference
// as a document path or as proof of identity.
export async function createReferencedSupportRequest(profile:CustomerProfile,serviceId:ServiceId,consultantId:string|null,requirement:string):Promise<string>{
  const {auth,db}=await customerServices();
  const checkIdentity=()=>{
    if(auth.currentUser?.uid!==profile.uid||!isCustomerIdentity(auth.currentUser))
      throw new Error('Please log in again.');
  };
  checkIdentity();
  const requestRef=doc(collection(db,REQUESTS));
  const guardRef=doc(db,GUARDS,profile.uid);
  const initials=referenceInitials(profile.name);
  try { return await runReferenceTransaction(db,async (tx,observe)=>{
    checkIdentity();
    const day=referenceDay();
    const counterRef=doc(db,REFERENCE_COUNTERS,day);
    const snapshot=await tx.get(counterRef);
    checkIdentity();
    const previous=snapshot.exists()?snapshot.data().count:0;
    if(typeof previous!=='number'||!Number.isSafeInteger(previous)||previous<0)
      throw new Error('The request sequence is unavailable. Please contact Thaniye.');
    observe(day,previous);
    const serial=previous+1;
    const publicReference=formatRequestReference(day,initials,serial);
    tx.set(counterRef,{count:serial,lastRequestId:requestRef.id,updatedAt:serverTimestamp()});
    tx.set(requestRef,{
      uid:profile.uid,serviceId,consultantId,requirement:requirement.trim(),
      status:'awaiting_confirmation',consentVersion:'support-v3',
      createdAt:serverTimestamp(),updatedAt:serverTimestamp(),
      referenceDay:day,referenceInitials:initials,referenceSerial:serial,publicReference,
    });
    tx.set(guardRef,{requestId:requestRef.id,lastRequestAt:serverTimestamp()});
    return publicReference;
  }); } catch (error) {
    if ((error as {code?:string})?.code === 'permission-denied') {
      // A recent confirmed guard supports a countdown; unrelated denied writes
      // must still produce a genuine error rather than a misleading timer.
      let until=0;
      try {
        checkIdentity();
        const guard=await withDeadline(getDocFromServer(guardRef),4000);
        checkIdentity();
        until=untilFromTimestamp(guard.data()?.lastRequestAt);
      } catch {/* Do not guess a cooldown from an unreadable guard. */}
      if(until>Date.now())throw new SupportRequestCooldownError(until);
      throw new Error('Support request could not be saved. Please try again or contact Thaniye.');
    }
    throw error;
  }
}
