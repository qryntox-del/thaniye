import { collection, doc, getDocsFromServer, limit, query, runTransaction, serverTimestamp, where, writeBatch } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { requireAdmin } from './directoryFirestore';
import { CUSTOMERS, REMOVED_CUSTOMERS, REQUESTS } from '../customer/customerStore';
import { withDeadline } from '../integrations/publicRequest';
import { CARE_ALLOCATIONS } from '../customer/careReference';

// This is intentionally not a phone-number lookup. The selected document ID
// is the sole deletion target, even when several accounts share a number.
export async function deleteCustomerRecords(uid:string){
  if(!uid||uid.includes('/'))throw new Error('Invalid customer record.');
  const admin=await requireAdmin();
  if(auth.currentUser?.isAnonymous)throw new Error('Sign in with an administrator account.');
  const checkAdmin=()=>{
    const user=auth.currentUser;
    if(!user||user.uid!==admin||user.isAnonymous)throw new Error('Administrator session changed.');
  };
  const customer=doc(db,CUSTOMERS,uid);
  const removed=doc(db,REMOVED_CUSTOMERS,uid);
  const guard=doc(db,'thaniye_request_guards',uid);
  // First lock the old UID on the server. The UID-only marker prevents both
  // new requests and recreation by remembered anonymous credentials.
  await withDeadline(runTransaction(db,async tx=>{
    checkAdmin();
    const existing=await tx.get(customer);
    const marker=await tx.get(removed);
    checkAdmin();
    if(!existing.exists()&&!marker.exists())throw new Error('Customer not found. Refresh the list.');
    if(!marker.exists())tx.set(removed,{removedAt:serverTimestamp()});
  }),20000);
  // Delete existing request documents in bounded, retryable batches.
  // Keep the customer row until ALL matching requests have been removed.
  // If interrupted, choosing Delete on the same row resumes the cleanup.
  for(let page=0;page<100;page++){
    checkAdmin();
    const snapshot=await withDeadline(getDocsFromServer(query(collection(db,REQUESTS),where('uid','==',uid),limit(30))),15000);
    if(snapshot.empty){
      checkAdmin();
      await withDeadline(runTransaction(db,async tx=>{
        checkAdmin();
        const existing=await tx.get(customer);
        const guardSnapshot=await tx.get(guard);
        if(!existing.exists()){if(guardSnapshot.exists())tx.delete(guard);return;}
        const allocationId=existing.data().careAllocationId;
        if(typeof allocationId==='string'){
          if(!/^CARE:[A-Za-z0-9]{20}$/.test(allocationId))throw new Error('Care reference requires administrator review.');
          const allocation=doc(db,CARE_ALLOCATIONS,allocationId);
          const receipt=await tx.get(allocation);
          if(receipt.exists())tx.delete(allocation);
        }
        if(guardSnapshot.exists())tx.delete(guard);
        tx.delete(customer);
      }),20000);
      return {admin};
    }
    for(let i=0;i<snapshot.docs.length;i+=5){
      checkAdmin();
      const batch=writeBatch(db);
      for(const item of snapshot.docs.slice(i,i+5)){
        if(item.data().uid!==uid)throw new Error('Unexpected request owner. Deletion stopped.');
        batch.delete(item.ref);
      }
      await withDeadline(batch.commit(),20000);
    }
  }
  throw new Error('Some requests may have been removed. Retry Delete to finish the remaining records.');
}
