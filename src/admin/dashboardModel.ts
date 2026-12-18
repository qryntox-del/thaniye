export const CONTACT_COLLECTION = 'thaniye_v5_contact';
export const ENQUIRY_COLLECTION = 'thaniye_v5_enquiries';
export const AUDIT_COLLECTION = 'thaniye_v5_admin_activity';
export const DEFAULT_NUMBER = '917907204187';
export const CATEGORIES = [
  ['general','General enquiries'],
  ['mental-wellness','Mental health'],
  ['financial-advisory-support','Financial guidance'],
  ['lifestyle-coaching','Lifestyle coaching'],
] as const;
export type Category = typeof CATEGORIES[number][0];
export const STATUSES = ['new','in-progress','follow-up','resolved','cancelled'] as const;
export type EnquiryStatus = typeof STATUSES[number];
export const STATUS_LABELS: Record<EnquiryStatus,string> = {new:'New','in-progress':'In progress','follow-up':'Follow-up',resolved:'Resolved',cancelled:'Cancelled'};
export interface EnquiryRecord { id:string; category:Category; status:EnquiryStatus; receivedAt:number; revision:number }
export type Period = 'day'|'month'|'year';
export type Metric = 'received'|'resolved';
export function normalizeContact(raw:string){
  const value=raw.trim();
  if(!/^\+[1-9][\d ()-]+$/.test(value))return null;
  const digits=value.replace(/\D/g,'');
  return /^[1-9]\d{7,14}$/.test(digits)?digits:null;
}
export function contactDisplay(digits:string){
  return /^91\d{10}$/.test(digits)?'+91 '+digits.slice(2,7)+' '+digits.slice(7):'+'+digits;
}
const OFFSET=330*60*1000, HOUR=3600000, DAY=24*HOUR;
export function localDate(ms:number){return new Date(ms+OFFSET).toISOString().slice(0,10);}
export function localTime(ms:number){return new Date(ms+OFFSET).toISOString().slice(11,16);}
export function indiaDateInput(ms:number){return localDate(ms)+'T'+localTime(ms);}
export function localDateTime(value:string){
  if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value))return NaN;
  const ms=Date.parse(value+':00+05:30');
  return Number.isFinite(ms)&&indiaDateInput(ms)===value?ms:NaN;
}
export function getRange(period:Period,day:string){
  const date = new Date(day+'T00:00:00Z');
  if(!Number.isFinite(date.getTime())) throw new Error('Select a valid date.');
  const year=date.getUTCFullYear(),month=date.getUTCMonth();
  const startUtc=period==='day'?date.getTime():Date.UTC(year,period==='month'?month:0,1);
  const endUtc=period==='day'?startUtc+DAY:period==='month'?Date.UTC(year,month+1,1):Date.UTC(year+1,0,1);
  const bucketCount=period==='day'?24:period==='month'?Math.round((endUtc-startUtc)/DAY):12;
  return {start:startUtc-OFFSET,end:endUtc-OFFSET,bucketCount,period};
}
export type DateRange=ReturnType<typeof getRange>;
export function bucketIndex(ms:number,r:DateRange){
  if(ms<r.start||ms>=r.end)return -1;
  return r.period==='day'?Math.floor((ms-r.start)/HOUR):r.period==='month'?Math.floor((ms-r.start)/DAY):new Date(ms+OFFSET).getUTCMonth();
}
export function bucketLabels(r:DateRange){
  return Array.from({length:r.bucketCount},(_,i)=>r.period==='day'?String(i).padStart(2,'0')+':00':r.period==='month'?String(i+1):new Intl.DateTimeFormat('en',{month:'short',timeZone:'UTC'}).format(new Date(Date.UTC(2020,i,1))));
}
export function summarise(records:EnquiryRecord[],r:DateRange,category:Category|'all',metric:Metric){
  const filtered=records.filter(e=>bucketIndex(e.receivedAt,r)>=0&&(category==='all'||e.category===category));
  const buckets=Array<number>(r.bucketCount).fill(0);
  const statuses=Object.fromEntries(STATUSES.map(s=>[s,0])) as Record<EnquiryStatus,number>;
  const categories=Object.fromEntries(CATEGORIES.map(([c])=>[c,0])) as Record<Category,number>;
  for(const e of filtered){
    statuses[e.status]++;categories[e.category]++;
    if(metric==='received'||e.status==='resolved')buckets[bucketIndex(e.receivedAt,r)]++;
  }
  return {filtered,buckets,statuses,categories,total:filtered.length,open:statuses.new+statuses['in-progress']+statuses['follow-up']};
}
