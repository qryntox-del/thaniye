import { collection, doc, serverTimestamp, type Firestore, type Transaction } from 'firebase/firestore';
import { referenceDay, referenceInitials, formatRequestReference, REFERENCE_COUNTERS, PUBLIC_REFERENCE_PATTERN } from './requestReference';

// The receipt is private; the shared counter contains only an opaque
// allocation token, never a customer UID/name/initials.
import type { ObserveReferenceCount } from './referenceRetry.mjs';
export const CARE_ALLOCATIONS = 'thaniye_care_reference_allocations';
export const CARE_REFERENCE_FIELDS = ['referenceDay','referenceInitials','referenceSerial','publicReference','careAllocationId'] as const;

export function displayCareId(uid:string,data:Record<string,unknown>):string {
  const reference=data.publicReference;
  return typeof reference==='string'&&PUBLIC_REFERENCE_PATTERN.test(reference)?reference:'TH-'+uid;
}

// Call after all caller reads, before any caller write, in the same transaction
// that creates/updates the customer profile. Its returned fields must be saved
// on that profile, or the paired Firestore rules reject the allocation.
export async function allocateCareReference(db:Firestore,tx:Transaction,uid:string,name:string,date:Date,observe:ObserveReferenceCount){
  const day=referenceDay(date);
  const initials=referenceInitials(name);
  const counter=doc(db,REFERENCE_COUNTERS,day);
  const current=await tx.get(counter);
  const count=current.exists()?current.data().count:0;
  if(typeof count!=='number'||!Number.isSafeInteger(count)||count<0)
    throw new Error('Reference counter requires administrator review.');
  observe(day,count);
  const serial=count+1;
  const publicReference=formatRequestReference(day,initials,serial);
  // Colon is disallowed in request IDs by the existing reference counter rules.
  const careAllocationId='CARE:'+doc(collection(db,CARE_ALLOCATIONS)).id;
  tx.set(counter,{count:serial,lastRequestId:careAllocationId,updatedAt:serverTimestamp()});
  tx.set(doc(db,CARE_ALLOCATIONS,careAllocationId),{uid,referenceDay:day,referenceSerial:serial,createdAt:serverTimestamp()});
  return {publicReference,referenceDay:day,referenceInitials:initials,referenceSerial:serial,careAllocationId};
}
