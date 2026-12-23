// Public request reference is separate from the private Firestore document ID.
export const REFERENCE_COUNTERS='thaniye_reference_counters';
export const MAX_REFERENCE_SERIAL=9999;
export const PUBLIC_REFERENCE_PATTERN=/^TH[0-9]{8}\/[A-Z]{2}\/[0-9]{4,9}$/;
export const LEGACY_REFERENCE_PATTERN=/^[A-Za-z0-9_-]{1,150}$/;

export function referenceDay(now:Date=new Date()):string {
  // The business day is India time, independent of the visitor's timezone.
  return new Date(now.getTime()+330*60000).toISOString().slice(0,10).replace(/-/g,'');
}

export function referenceInitials(name:string):string {
  const words=name.normalize('NFKD').replace(/[\u0300-\u036f]/g,'')
    .toUpperCase().match(/[A-Z]+/g)??[];
  if(words.length>=2)return (words[0]??'X').charAt(0)+(words[words.length-1]??'X').charAt(0);
  if(words.length===1)return (words[0]??'XX').slice(0,2).padEnd(2,'X');
  return 'XX';
}

export function formatRequestReference(day:string,initials:string,serial:number):string {
  if(!/^[0-9]{8}$/.test(day)||! /^[A-Z]{2}$/.test(initials)||
    !Number.isSafeInteger(serial)||serial<1||serial>MAX_REFERENCE_SERIAL)
    throw new Error('Invalid or exhausted daily request reference sequence. Please contact Thaniye.');
  return 'TH'+day+'/'+initials+'/'+String(serial).padStart(4,'0');
}

export function requestDisplayReference(documentId:string,data:Record<string,unknown>):string {
  const reference=data.publicReference;
  return typeof reference==='string'&&PUBLIC_REFERENCE_PATTERN.test(reference)?reference:documentId;
}
export function validRequestReference(reference:unknown):reference is string {
  return typeof reference==='string'&&(PUBLIC_REFERENCE_PATTERN.test(reference)||LEGACY_REFERENCE_PATTERN.test(reference));
}
