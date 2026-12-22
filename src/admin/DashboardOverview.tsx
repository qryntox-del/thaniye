import {useEffect,useMemo,useState,useRef,useId} from 'react';
import {CalendarDays,Download,MessageCircle,RefreshCw,AlertCircle,CheckCircle2,UsersRound,ClipboardList,ArrowUpRight,UserRound} from 'lucide-react';
import {localDate,getRange,bucketLabels,type Period} from './dashboardModel';
import {REQUEST_CATEGORIES,REQUEST_STATUSES,REQUEST_STATUS_LABELS,summariseRequests,metricCount,metricLabels,type RequestCategory,type RequestMetric,type DashboardRequest} from './supportDashboardModel';
import {subscribeToSupportRequests} from './supportDashboardFirestore';

const number=(n:number)=>new Intl.NumberFormat('en-IN').format(n);
function useSupportRequestData(){
  const [period,setPeriod]=useState<Period>('month');
  const [day,setDay]=useState(()=>localDate(Date.now()));
  const [category,setCategory]=useState<RequestCategory|'all'>('all');
  const [records,setRecords]=useState<DashboardRequest[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const [partial,setPartial]=useState(false);
  const [loadedKey,setLoadedKey]=useState('');
  const [revision,setRevision]=useState(0);
  const range=useMemo(()=>getRange(period,day),[period,day]);
  const rangeKey=period+':'+range.start+':'+revision;
  useEffect(()=>{
    let active=true;
    setLoading(true);setError('');setPartial(false);setRecords([]);setLoadedKey('');
    const timer=window.setTimeout(()=>{
      if(active){setLoading(false);setError('Request activity could not be confirmed. Retry when connected.');}
    },15000);
    const failed=()=>{
      if(!active)return;
      window.clearTimeout(timer);setLoading(false);setError('Request activity is unavailable. Check your administrator access and connection.');
    };
    const stop=subscribeToSupportRequests(range,result=>{
      if(!active)return;
      window.clearTimeout(timer);
      setLoading(false);setError('');setRecords(result.records);setPartial(result.partial);setLoadedKey(rangeKey);
    },failed);
    return ()=>{active=false;window.clearTimeout(timer);stop();};
  },[range,rangeKey]);
  return {period,setPeriod,day,setDay,category,setCategory,records,loading:loading||(!error&&loadedKey!==rangeKey),error,partial,range,refresh:()=>setRevision(n=>n+1),available:!loading&&!error&&!partial&&loadedKey===rangeKey};
}
type Data=ReturnType<typeof useSupportRequestData>;
function PeriodFilters({data,includeCategory=true}:{data:Data;includeCategory?:boolean}){
  return <div className="td-filters">
    <div className="td-period" role="group" aria-label="Report period">{(['day','month','year'] as const).map(p=><button type="button" key={p} aria-pressed={data.period===p} className={data.period===p?'td-period-active':''} onClick={()=>data.setPeriod(p)}>{p[0].toUpperCase()+p.slice(1)}</button>)}</div>
    <label className="td-date"><CalendarDays size={15}/><input aria-label="Report date" type="date" required max={localDate(Date.now())} min="2020-01-01" value={data.day} onChange={e=>{if(e.target.value&&e.target.validity.valid)data.setDay(e.target.value);}}/></label>
    {includeCategory&&<select aria-label="Filter service" value={data.category} onChange={e=>data.setCategory(e.target.value as RequestCategory|'all')}><option value="all">All services</option>{REQUEST_CATEGORIES.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select>}
  </div>;
}
function DataNotice({data}:{data:Data}){
  if(data.loading)return <p className="td-data-note" role="status">Loading support requests…</p>;
  if(data.error)return <div className="td-data-note td-warning" role="alert"><AlertCircle size={16}/><span>{data.error}</span><button type="button" className="tf-secondary" onClick={()=>void data.refresh()}><RefreshCw size={14}/> Retry</button></div>;
  if(data.partial)return <div className="td-data-note td-warning" role="alert">Too many or invalid records for this period. Select a shorter period; totals and graph are withheld to avoid misleading numbers.</div>;
  return null;
}
function TrendChart({values,labels,available,metric}:{values:number[];labels:string[];available:boolean;metric:RequestMetric}){
  const id=useId().replace(/:/g,'');
  const [hover,setHover]=useState<number|null>(null);
  const chartRef=useRef<HTMLDivElement>(null);
  const [width,setWidth]=useState(780);
  useEffect(()=>{
    const element=chartRef.current;if(!element)return;
    const measure=()=>setWidth(Math.max(300,Math.round(element.clientWidth)));
    measure();
    if(typeof ResizeObserver==='undefined'){window.addEventListener('resize',measure);return()=>window.removeEventListener('resize',measure);}
    const observer=new ResizeObserver(measure);observer.observe(element);return()=>observer.disconnect();
  },[]);
  useEffect(()=>setHover(null),[values,labels]);
  const height=width<460?206:248, left=width<460?35:44,right=width<460?12:20,top=20,bottom=43;
  const plotW=width-left-right,plotH=height-top-bottom;
  const max=Math.max(4,Math.ceil(Math.max(0,...values)/4)*4);
  const x=(i:number)=>left+(values.length<=1?plotW/2:i/(values.length-1)*plotW);
  const y=(v:number)=>top+plotH-(v/max)*plotH;
  const path=values.map((v,i)=>(i?'L':'M')+x(i)+' '+y(v)).join(' ');
  const area=path+' L '+x(values.length-1)+' '+(top+plotH)+' L '+x(0)+' '+(top+plotH)+' Z';
  const ticks=labels.map((l,i)=>({l,i})).filter(({i})=>i===0||i===labels.length-1||i%Math.ceil(labels.length/(width<460?4:7))===0);
  return <div ref={chartRef} className="td-chart-wrap"><svg viewBox={'0 0 '+width+' '+height} role="img" aria-label={available?metricLabels[metric]+' grouped by request creation date':'Graph unavailable'} preserveAspectRatio="xMidYMid meet">
    <defs><linearGradient id={id} x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#819457" stopOpacity=".23"/><stop offset="100%" stopColor="#819457" stopOpacity=".015"/></linearGradient></defs>
    {[0,1,2,3,4].map(i=><g key={i}><line x1={left} x2={width-right} y1={y(i*max/4)} y2={y(i*max/4)} stroke="#e3e7dc" strokeDasharray="4 4"/><text x={left-12} y={y(i*max/4)+4} textAnchor="end" fill="#667263" fontSize="10.5">{available?number(i*max/4):'—'}</text></g>)}
    {available&&<><path d={area} fill={'url(#'+id+')'}/><path d={path} fill="none" stroke="#627743" strokeWidth="2.8" strokeLinejoin="round" strokeLinecap="round"/>
      {values.map((v,i)=><g key={i}><title>{labels[i]}: {v}</title><circle cx={x(i)} cy={y(v)} r={hover===i?5:2.5} fill={hover===i?'#fff':'#627743'} stroke="#627743" strokeWidth="1.6"/><rect x={Math.max(left-7,x(i)-(plotW/Math.max(1,values.length-1))/2)} y={top} width={Math.min(40,plotW/Math.max(1,values.length-1))} height={plotH} fill="transparent" onPointerEnter={()=>setHover(i)} onPointerLeave={()=>setHover(null)}/></g>)}
      {hover!==null&&hover<values.length&&<g pointerEvents="none"><line x1={x(hover)} x2={x(hover)} y1={top} y2={top+plotH} stroke="#9aaa86" strokeDasharray="3 3"/><rect x={Math.min(width-128,Math.max(left,x(hover)-58))} y={Math.max(0,y(values[hover])-34)} width="108" height="25" rx="6" fill="#30482f"/><text x={Math.min(width-128,Math.max(left,x(hover)-58))+54} y={Math.max(0,y(values[hover])-34)+16} fill="white" textAnchor="middle" fontSize="11">{labels[hover]} · {values[hover]}</text></g>}
    </>}
    {ticks.map(({l,i})=><text key={i} x={x(i)} y={height-15} textAnchor={i===0?'start':i===labels.length-1?'end':'middle'} fontSize="11" fill="#667263">{l}</text>)}
  </svg>{!available&&<div className="td-chart-empty">Waiting for confirmed request data</div>}{available&&values.every(v=>v===0)&&<div className="td-chart-empty">No support requests for this selection</div>}</div>;
}
export function DashboardOverview({onNavigate,publishedConsultants,directoryLoading}:{onNavigate:(tab:'customers'|'support-requests'|'profiles')=>void;publishedConsultants:number|null;directoryLoading:boolean}){
  const data=useSupportRequestData();
  const [metric,setMetric]=useState<RequestMetric>('all');
  const summary=useMemo(()=>summariseRequests(data.records,data.range,data.category,metric),[data.records,data.range,data.category,metric]);
  const labels=useMemo(()=>bucketLabels(data.range),[data.range]);
  const value=(n:number)=>data.available?number(n):'—';
  function exportReport(){
    if(!data.available)return;
    const rows=[['Period',data.period],['Date',data.day],['Service',data.category],['Source','Website support requests by creation date'],['Metric','Count'],['Saved requests',String(summary.total)],...REQUEST_STATUSES.map(s=>[REQUEST_STATUS_LABELS[s],String(summary.statuses[s])])];
    const csv=rows.map(row=>row.join(',')).join('\r\n');
    const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
    const a=document.createElement('a');a.href=url;a.download='thaniye-support-requests-'+data.day+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  return <div className="td-overview td-overview-simple">
    <div className="td-greeting td-dashboard-title"><div><h1>Dashboard</h1><p>Manage your consultants, customers and support requests.</p></div><button type="button" onClick={()=>onNavigate('support-requests')}><ClipboardList size={17}/> View requests</button></div>
    <div className="td-kpi-grid td-kpi-summary">
      <article className="td-kpi"><div className="td-kpi-top"><span>Saved requests</span><span className="td-square"><MessageCircle size={19}/></span></div><strong>{value(summary.total)}</strong><small>Selected report period</small></article>
      <article className="td-kpi"><div className="td-kpi-top"><span>Resolved requests</span><span className="td-square"><CheckCircle2 size={19}/></span></div><strong>{value(summary.statuses.resolved)}</strong><small>Currently resolved · selected period</small></article>
      <article className="td-kpi"><div className="td-kpi-top"><span>Published consultants</span><span className="td-square"><UsersRound size={19}/></span></div><strong>{publishedConsultants===null?'—':number(publishedConsultants)}</strong><small>{publishedConsultants!==null?'Visible on the website':directoryLoading?'Loading directory…':'Directory unavailable'}</small></article>
    </div>
    <section className="td-card td-chart-card td-chart-simple">
      <div className="td-card-heading"><div><h2>Support request activity</h2><p>Updates when website requests are saved. WhatsApp receipt is confirmed by your team.</p></div><div className="td-chart-actions">
        <button type="button" className="tf-secondary td-icon-button" aria-label="Refresh graph" title="Refresh graph" onClick={()=>void data.refresh()} disabled={data.loading}><RefreshCw size={17}/></button>
        <button type="button" className="tf-secondary td-icon-button" aria-label="Export support request report CSV" title="Export support request report CSV" onClick={exportReport} disabled={!data.available}><Download size={17}/></button>
      </div></div>
      <div className="td-chart-controls"><PeriodFilters data={data}/><select aria-label="Graph metric" value={metric} onChange={e=>setMetric(e.target.value as RequestMetric)}>{Object.entries(metricLabels).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></div>
      <DataNotice data={data}/>
      <div className="td-chart-value">{value(metricCount(summary,metric))} <small>{metricLabels[metric]}</small></div>
      <TrendChart values={summary.buckets} labels={labels} available={data.available} metric={metric}/>
      <div className="td-chart-meta"><span>India time (IST)</span><span>Grouped by request creation date</span></div>
    </section>
    <section className="td-shortcuts" aria-label="Quick access">
      <button type="button" className="td-shortcut" onClick={()=>onNavigate('customers')}><span className="td-square"><UserRound size={19}/></span><span><strong>Customers</strong><small>Registered profiles</small></span><ArrowUpRight size={17}/></button>
      <button type="button" className="td-shortcut" onClick={()=>onNavigate('support-requests')}><span className="td-square"><ClipboardList size={19}/></span><span><strong>Support requests</strong><small>Review and update status</small></span><ArrowUpRight size={17}/></button>
      <button type="button" className="td-shortcut" onClick={()=>onNavigate('profiles')}><span className="td-square"><UsersRound size={19}/></span><span><strong>Consultants</strong><small>Manage public profiles</small></span><ArrowUpRight size={17}/></button>
    </section>
  </div>;
}

