import { doc, collection, serverTimestamp } from 'firebase/firestore';
import { customerServices, isCustomerIdentity, REQUESTS, type CustomerProfile } from './customerStore';
import { referenceDay,referenceInitials,formatRequestReference,REFERENCE_COUNTERS } from './requestReference';
import type { ServiceId } from '../types/consultation';
import { runReferenceTransaction } from './referenceTransaction';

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
  const guardRef=doc(db,'thaniye_request_guards',profile.uid);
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
      throw new Error('Support request could not be saved. If you recently submitted, wait 30 seconds and retry. If the problem continues, refresh or contact Thaniye.');
    }
    throw error;
  }
}
