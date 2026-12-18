import type { ConsultantProfile, ServiceItem } from './types/consultation';

const aliases: Record<string,string> = {
  'mental-wellness': 'mental illness depression psychology psychologist therapy counselling counseling panic worry relationship family burnout confidence emotional help',
  'financial-advisory-support': 'finance money debt budget budgeting savings saving financial planner debts',
  'lifestyle-coaching': 'health wellness fitness sleep eating exercise activity weight routines habits lifestyle'
};
export interface SearchEntry {
  title:string;
  description:string;
  anchor:string;
  keywords:string;
  kind:'service'|'consultant'|'page';
  consultantId?:string;
}
const pages: SearchEntry[] = [
  {kind:'page',title:'About Thaniye',description:'Our vision and mission',anchor:'about',keywords:'brand company about'},
  {kind:'page',title:'Meet our consultants',description:'Explore professional support',anchor:'consultants',keywords:'doctor professional specialist profile qualifications experience'},
  {kind:'page',title:'Book an appointment',description:'Request an online consultation',anchor:'appointment',keywords:'booking session availability date time fee price payment upi'},
  {kind:'page',title:'How it works',description:'Steps to request a consultation',anchor:'how-it-works',keywords:'online video process meeting'},
  {kind:'page',title:'Gallery',description:'Activity photos and public resources',anchor:'gallery',keywords:'gallery photo activities events resources document pdf'},
  {kind:'page',title:'FAQs',description:'Fees, privacy, safeguards and consultation information',anchor:'faqs',keywords:'questions privacy children parent consent emergency urgent fee payment'},
  {kind:'page',title:'Contact us',description:'Reach Thaniye on WhatsApp',anchor:'contact',keywords:'contact phone whatsapp help number email'},
  {kind:'page',title:'Home',description:'Return to the Thaniye home section',anchor:'home',keywords:'home introduction main landing'}
];
export const QUICK_QUERIES = [
  {label:'Anxiety',query:'anxiety'},
  {label:'Budgeting',query:'budget'},
  {label:'Better sleep',query:'sleep'},
  {label:'Booking',query:'booking'},
] as const;

export function createSearchEntries(services:ServiceItem[],consultants:ConsultantProfile[]=[]):SearchEntry[]{
  return [
    ...services.map((s):SearchEntry=>({kind:'service',title:s.title,description:s.summary,anchor:'service-'+s.id,keywords:[s.shortTag,...s.focusAreas,aliases[s.id]??''].join(' ')})),
    ...consultants.filter(c=>c.isVerified&&c.isActive).map((c):SearchEntry=>({kind:'consultant',title:c.fullName,description:c.specialization,anchor:'consultants',consultantId:c.id,keywords:[c.specialization,...(c.qualifications??[]),...c.languages].join(' ')})),
    ...pages,
  ];
}
export function normalizeQuery(value:string){
  return value.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}\p{M}]+/gu,' ').trim().replace(/\s+/g,' ');
}
/** Preserve the previous explicit admin command. Firebase still authenticates the account. */
export function isAdminCommand(value:string){return value.trim().toLowerCase().replace(/\s+/g,' ')==='open thaniye';}
export function searchEntries(entries:SearchEntry[],value:string):SearchEntry[]{
  const q=normalizeQuery(value);if(!q)return [];
  const tokens=q.split(' ');
  return entries.map((entry,index)=>{
    const title=normalizeQuery(entry.title),detail=normalizeQuery(entry.description+' '+entry.keywords);
    if(!tokens.every(word=>(title+' '+detail).includes(word)))return null;
    const rating=(title===q?120:title.startsWith(q)?70:title.includes(q)?40:0)
      +tokens.filter(word=>title.split(' ').includes(word)).length*12
      +tokens.filter(word=>title.includes(word)).length*5;
    return {entry,index,rating};
  }).filter((item):item is NonNullable<typeof item>=>item!==null)
    .sort((a,b)=>b.rating-a.rating||a.index-b.index).map(item=>item.entry);
}
