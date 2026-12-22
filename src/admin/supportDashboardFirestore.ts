import {collection,limit,onSnapshot,orderBy,query,Timestamp,where} from 'firebase/firestore';
import {auth,db} from '../lib/firebase';
import {requireAdmin} from './directoryFirestore';
import type {DateRange} from './dashboardModel';
import {parseDashboardRequest,type DashboardRequest} from './supportDashboardModel';
type Result={records:DashboardRequest[];partial:boolean};
// Subscribe only while an explicitly authorised admin dashboard is mounted.
// Aggregate request metadata; never include names, phones or notes in reports.
export function subscribeToSupportRequests(range:DateRange,onData:(r:Result)=>void,onError:()=>void){
  let active=true;
  let stop:(()=>void)|undefined;
  void requireAdmin().then(uid=>{
    if(!active)return;
    if(auth.currentUser?.uid!==uid){onError();return;}
    const requests=query(collection(db,'thaniye_support_requests'),
      where('createdAt','>=',Timestamp.fromMillis(range.start)),
      where('createdAt','<',Timestamp.fromMillis(range.end)),
      orderBy('createdAt','desc'),limit(1001));
    stop=onSnapshot(requests,{includeMetadataChanges:true},snapshot=>{
      if(!active)return;
      if(auth.currentUser?.uid!==uid||snapshot.metadata.fromCache||snapshot.metadata.hasPendingWrites){onError();return;}
      const records=snapshot.docs.slice(0,1000).map(d=>{
        const raw=d.data();
        return parseDashboardRequest(d.id,raw,raw.createdAt instanceof Timestamp?raw.createdAt.toMillis():NaN);
      }).filter((r):r is DashboardRequest=>r!==null);
      onData({records,partial:snapshot.size>1000||records.length!==Math.min(snapshot.size,1000)});
    },()=>{if(active)onError();});
  }).catch(()=>{if(active)onError();});
  return ()=>{active=false;stop?.();};
}
