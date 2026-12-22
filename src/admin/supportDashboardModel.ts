import {bucketIndex,type DateRange} from './dashboardModel';
export const REQUEST_CATEGORIES=[
  ['mental-wellness','Mental Health Support'],
  ['financial-advisory-support','Financial Guidance'],
  ['lifestyle-coaching','Lifestyle Coaching'],
] as const;
export type RequestCategory=typeof REQUEST_CATEGORIES[number][0];
export const REQUEST_STATUSES=['awaiting_confirmation','received','resolved','cancelled'] as const;
export type SupportStatus=typeof REQUEST_STATUSES[number];
export const REQUEST_STATUS_LABELS:Record<SupportStatus,string>={
  awaiting_confirmation:'Awaiting confirmation',received:'Received',resolved:'Resolved',cancelled:'Cancelled',
};
export type RequestMetric='all'|SupportStatus;
export const metricLabels:Record<RequestMetric,string>={
  all:'All saved requests',awaiting_confirmation:'Awaiting confirmation',received:'Currently received',resolved:'Currently resolved',cancelled:'Cancelled',
};
export interface DashboardRequest {id:string;serviceId:RequestCategory;status:SupportStatus;createdAt:number}
export function parseDashboardRequest(id:string,data:Record<string,unknown>,createdAt:number):DashboardRequest|null{
  if(!REQUEST_CATEGORIES.some(([key])=>key===data.serviceId)||
      !REQUEST_STATUSES.includes(data.status as SupportStatus)||!Number.isFinite(createdAt))return null;
  return {id,serviceId:data.serviceId as RequestCategory,status:data.status as SupportStatus,createdAt};
}
export function summariseRequests(records:DashboardRequest[],range:DateRange,category:RequestCategory|'all',metric:RequestMetric){
  const buckets=Array<number>(range.bucketCount).fill(0);
  const statuses:Record<SupportStatus,number>={awaiting_confirmation:0,received:0,resolved:0,cancelled:0};
  let total=0;
  for(const record of records){
    const index=bucketIndex(record.createdAt,range);
    if(index<0||index>=range.bucketCount||(category!=='all'&&record.serviceId!==category))continue;
    total++;statuses[record.status]++;
    if(metric==='all'||record.status===metric)buckets[index]++;
  }
  return {buckets,statuses,total};
}
export function metricCount(summary:ReturnType<typeof summariseRequests>,metric:RequestMetric){
  return metric==='all'?summary.total:summary.statuses[metric];
}
