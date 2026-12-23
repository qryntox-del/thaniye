import { doc, getDocFromServer, runTransaction, type Firestore, type Transaction } from 'firebase/firestore';
import { REFERENCE_COUNTERS } from './requestReference';
import { retryReferenceAllocation, type ObserveReferenceCount } from './referenceRetry.mjs';

export function runReferenceTransaction<T>(db:Firestore, work:(tx:Transaction,observe:ObserveReferenceCount)=>Promise<T>):Promise<T>{
  return retryReferenceAllocation(
    observe=>runTransaction(db,tx=>work(tx,observe)),
    async day=>{
      const snapshot=await getDocFromServer(doc(db,REFERENCE_COUNTERS,day));
      const count=snapshot.exists()?snapshot.data().count:0;
      if(typeof count!=='number'||!Number.isSafeInteger(count)||count<0)
        throw new Error('Reference counter requires administrator review.');
      return count;
    }
  );
}
