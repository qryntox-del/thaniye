import './history.css';
import { useEffect,useRef,useState } from 'react';
import type { QueryDocumentSnapshot } from 'firebase/firestore';
import { historyDate,historyStatus,readRequestHistory,type HistoryItem,type HistoryScope } from './customerHistory';

export function RequestHistoryList({uid,scope}:{uid:string;scope:HistoryScope}){
  const [items,setItems]=useState<HistoryItem[]>([]);
  const [busy,setBusy]=useState(true);
  const [more,setMore]=useState(false);
  const [error,setError]=useState('');
  const generation=useRef(0);
  const cursor=useRef<QueryDocumentSnapshot|undefined>(undefined);
  async function load(append=false){
    const token=++generation.current;
    setBusy(true);setError('');
    if(!append){cursor.current=undefined;setItems([]);setMore(false);}
    try{
      const result=await readRequestHistory(uid,scope,append?cursor.current:undefined);
      if(token!==generation.current)return;
      cursor.current=result.cursor;setMore(result.more);
      setItems(old=>{
        const rows=new Map((append?old:[]).map(item=>[item.reference,item]));
        result.items.forEach(item=>rows.set(item.reference,item));
        return [...rows.values()].sort((a,b)=>(b.createdAt??0)-(a.createdAt??0));
      });
    }catch(e){
      if(token===generation.current)setError((e as {code?:string})?.code==='permission-denied'?'History access is currently unavailable. Please contact Thaniye.':'Could not load history. Check your connection and retry.');
    }finally{if(token===generation.current)setBusy(false);}
  }
  useEffect(()=>{void load();return()=>{generation.current++;};},[uid,scope]);
  return <section className="tc-history" aria-label="Request history">
    <div className="tc-history-heading"><h3>Request history</h3><button className="tc-history-action" type="button" disabled={busy} onClick={()=>void load()}>Refresh</button></div>
    {busy&&<p role="status">Loading history…</p>}
    {error&&<p role="alert">{error} <button type="button" className="tc-history-action" disabled={busy} onClick={()=>void load()}>Retry</button></p>}
    {!busy&&!error&&!items.length&&<p>No saved requests yet.</p>}
    {items.map(item=><article key={item.reference} className="tc-history-item">
      <strong>{item.service}</strong>
      <span>{historyDate(item.createdAt)}</span>
      <span className="tc-history-status">{historyStatus[item.status]}</span>
      <small>Reference: {item.reference}</small>
      {scope==='admin'&&<small>Last status update: {historyDate(item.updatedAt)}</small>}
    </article>)}
    {more&&<button type="button" className="tc-history-action" disabled={busy} onClick={()=>void load(true)}>Load more history</button>}
    {items.length>0&&<p className="tc-history-note">{more?'Showing loaded requests by date. Load more for remaining records. ':' '}Requests are not confirmed purchases or payments.</p>}
  </section>;
}
