import { collection, doc, getDocsFromServer, limit, orderBy, query, serverTimestamp, startAfter, Timestamp, type QueryDocumentSnapshot } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { requireAdmin } from './directoryFirestore';
import { runReferenceTransaction } from '../customer/referenceTransaction';
import { CUSTOMERS, REQUESTS } from '../customer/customerStore';
import { referenceDay, referenceInitials, formatRequestReference, PUBLIC_REFERENCE_PATTERN, REFERENCE_COUNTERS } from '../customer/requestReference';

const fields = ['publicReference','referenceDay','referenceInitials','referenceSerial'];
const pageSize = 50;
type Progress = { updated: number; existing: number; review: number };

// Explicit admin action only. Keep document identities, timestamps, status,
// private data and all already-issued references unchanged. Each legacy
// request consumes one serial using the same atomic counter as live requests.
export async function backfillRequestReferences(
  onProgress: (progress: Progress) => void,
  shouldContinue: () => boolean,
): Promise<Progress> {
  const admin = await requireAdmin();
  const check = () => {
    const user = auth.currentUser;
    if (!user || user.uid !== admin || user.isAnonymous)
      throw new Error('Sign in again as an active administrator.');
    return shouldContinue();
  };
  const result: Progress = { updated: 0, existing: 0, review: 0 };
  let cursor: QueryDocumentSnapshot | undefined;
  const base = collection(db, REQUESTS);
  while (check()) {
    const page = await getDocsFromServer(cursor
      ? query(base, orderBy('createdAt','asc'), startAfter(cursor), limit(pageSize))
      : query(base, orderBy('createdAt','asc'), limit(pageSize)));
    for (const row of page.docs) {
      if (!check()) return result;
      const data = row.data();
      if (typeof data.publicReference === 'string' && PUBLIC_REFERENCE_PATTERN.test(data.publicReference)) {
        result.existing++;
      } else if (fields.some(field => Object.hasOwn(data, field))) {
        // Never overwrite partial or corrupted reference data.
        result.review++;
      } else {
        const outcome = await runReferenceTransaction(db, async (tx,observe) => {
          if (!check()) return 'stopped' as const;
          const fresh = await tx.get(row.ref);
          if (!fresh.exists()) return 'gone' as const;
          const d = fresh.data();
          if (typeof d.publicReference === 'string' && PUBLIC_REFERENCE_PATTERN.test(d.publicReference)) return 'existing' as const;
          if (fields.some(field => Object.hasOwn(d, field)) ||
              !(d.createdAt instanceof Timestamp) || typeof d.uid !== 'string' || !d.uid)
            return 'review' as const;
          const customer = await tx.get(doc(db, CUSTOMERS, d.uid));
          if (!customer.exists() || typeof customer.data().name !== 'string' || !customer.data().name.trim() ||
              customer.data().uid !== d.uid) return 'review' as const;
          const day = referenceDay(d.createdAt.toDate());
          const initials = referenceInitials(customer.data().name);
          const counter = doc(db, REFERENCE_COUNTERS, day);
          const current = await tx.get(counter);
          const count = current.exists() ? current.data().count : 0;
          if (typeof count !== 'number' || !Number.isSafeInteger(count) || count < 0)
            throw new Error('Reference counter requires administrator review.');
          observe(day,count);
          const serial = count + 1;
          const publicReference = formatRequestReference(day, initials, serial);
          if (!check()) return 'stopped' as const;
          tx.set(counter, {count:serial,lastRequestId:row.id,updatedAt:serverTimestamp()});
          tx.update(row.ref, {publicReference,referenceDay:day,referenceInitials:initials,referenceSerial:serial});
          return 'updated' as const;
        });
        if (outcome === 'stopped') return result;
        if (outcome === 'updated') result.updated++;
        else if (outcome === 'existing') result.existing++;
        else if (outcome === 'review') result.review++;
      }
      onProgress({...result});
    }
    cursor = page.docs.at(-1);
    if (page.size < pageSize) break;
  }
  return result;
}
