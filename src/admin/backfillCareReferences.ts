import { collection, doc, getDocsFromServer, getCountFromServer, limit, orderBy, query, startAfter, Timestamp, type QueryDocumentSnapshot } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { requireAdmin } from './directoryFirestore';
import { CUSTOMERS, REMOVED_CUSTOMERS, parseCustomer } from '../customer/customerStore';
import { allocateCareReference, CARE_REFERENCE_FIELDS } from '../customer/careReference';
import { PUBLIC_REFERENCE_PATTERN } from '../customer/requestReference';
import { runReferenceTransaction } from '../customer/referenceTransaction';

type Progress={updated:number;existing:number;review:number};
const pageSize=50;

// Backfill original registration dates. Previously allocated IDs are never
// reissued or overwritten. No profile content, history or timestamps change.
export async function backfillCareReferences(onProgress:(p:Progress)=>void,shouldContinue:()=>boolean):Promise<Progress>{
  const admin=await requireAdmin();
  const check=()=>{
    const user=auth.currentUser;
    if(!user||user.uid!==admin||user.isAnonymous)throw new Error('Sign in as an active administrator.');
    return shouldContinue();
  };
  const result:Progress={updated:0,existing:0,review:0};
  let cursor:QueryDocumentSnapshot|undefined;
  let seen=0;
  const base=collection(db,CUSTOMERS);
  while(check()){
    const page=await getDocsFromServer(cursor?
      query(base,orderBy('createdAt','asc'),startAfter(cursor),limit(pageSize)):
      query(base,orderBy('createdAt','asc'),limit(pageSize)));
    for(const row of page.docs){
      if(!check())return result;
      seen++;
      const d=row.data();
      if(typeof d.publicReference==='string'&&PUBLIC_REFERENCE_PATTERN.test(d.publicReference)){
        result.existing++;
      }else if(CARE_REFERENCE_FIELDS.some(field=>Object.hasOwn(d,field))){
        result.review++;
      }else{
        const outcome=await runReferenceTransaction(db,async (tx,observe)=>{
          if(!check())return 'stopped' as const;
          const fresh=await tx.get(row.ref);
          if(!fresh.exists())return 'gone' as const;
          const v=fresh.data();
          if(typeof v.publicReference==='string'&&PUBLIC_REFERENCE_PATTERN.test(v.publicReference))return 'existing' as const;
          const profile=parseCustomer(row.id,v);
          if(!profile||!(v.createdAt instanceof Timestamp)||CARE_REFERENCE_FIELDS.some(field=>Object.hasOwn(v,field)))
            return 'review' as const;
          const removed=await tx.get(doc(db,REMOVED_CUSTOMERS,row.id));
          if(removed.exists())return 'review' as const;
          if(!check())return 'stopped' as const;
          const fields=await allocateCareReference(db,tx,row.id,profile.name,v.createdAt.toDate(),observe);
          if(!check())throw new Error('Reference update paused.');
          tx.update(row.ref,fields);
          return 'updated' as const;
        });
        if(outcome==='stopped')return result;
        if(outcome==='updated')result.updated++;
        else if(outcome==='existing')result.existing++;
        else if(outcome==='review')result.review++;
      }
      onProgress({...result});
    }
    cursor=page.docs.at(-1);
    if(page.size<pageSize)break;
  }
  if(check()){
    // orderBy omits records without createdAt; flag an unmatched count for
    // review rather than claiming that malformed data was migrated.
    const total=(await getCountFromServer(base)).data().count;
    result.review+=Math.max(0,total-seen);
  }
  return result;
}
