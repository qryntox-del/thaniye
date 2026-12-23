import { validRequestReference } from './requestReference';
// Only the UID and public request reference (which can contain initials)
// are stored temporarily; no full name, phone or enquiry.
type Handoff={uid:string;reference:string;at:number};
const STORAGE='thaniye:whatsapp-return:v1';
const MAX_AGE=2*60*60*1000;
let memory:Handoff|null=null;
export function fullName(name:string){
  return name.trim().replace(/[\u0000-\u001f\u007f]/g,' ').trim().replace(/\s+/g,' ').slice(0,80)||'Customer';
}
export function whatsappDraft(reference:string,name:string,gender:string,serviceTitle:string){
  const displayGender=gender.replace(/[\u0000-\u001f\u007f]/g,' ').slice(0,40);
  const displayService=serviceTitle.replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim();
  return ['Hello Thaniye, I would like to request support.', 'Request reference: '+reference, 'Full name: '+fullName(name), 'Gender: '+displayGender, 'Support requested: '+displayService].join('\n');
}
export function rememberWhatsAppHandoff(uid:string,reference:string){
  memory={uid,reference,at:Date.now()};
  try{sessionStorage.setItem(STORAGE,JSON.stringify(memory));}catch{/* Some in-app browsers disable storage. */}
}
export function clearWhatsAppHandoff(){
  memory=null;
  try{sessionStorage.removeItem(STORAGE);}catch{/* Storage is optional. */}
}
export function consumeWhatsAppHandoff(uid:string):Handoff|null{
  let record=memory;
  if(!record){
    try{const raw=sessionStorage.getItem(STORAGE);record=raw?JSON.parse(raw):null;}catch{return null;}
  }
  if(!record)return null;
  if(record.uid!==uid||!validRequestReference(record.reference)||!Number.isFinite(record.at)||record.at>Date.now()+1000||Date.now()-record.at>MAX_AGE){
    clearWhatsAppHandoff();return null;
  }
  clearWhatsAppHandoff();
  return record;
}

// Brief original three-note chime; no third-party audio downloads.
let audio:AudioContext|null=null;
function audioContext(){
  if(audio&&audio.state!=='closed')return audio;
  const Constructor=window.AudioContext??(window as Window & {webkitAudioContext?:typeof AudioContext}).webkitAudioContext;
  if(!Constructor)return null;
  try{audio=new Constructor();return audio;}catch{return null;}
}
export function primeThankYouSound(){
  const ctx=audioContext();
  if(ctx&&ctx.state!=='running')void ctx.resume().catch(()=>{});
}
export function playThankYouSound(){
  const ctx=audioContext();
  if(!ctx)return;
  const requested=Date.now();
  const chime=()=>{
    if(ctx.state!=='running'||document.hidden||Date.now()-requested>1500)return;
    const start=ctx.currentTime+.035;
    [523.25,659.25,783.99].forEach((frequency,index)=>{
      const time=start+index*.105;
      const oscillator=ctx.createOscillator(),gain=ctx.createGain();
      oscillator.type='sine';oscillator.frequency.value=frequency;
      gain.gain.setValueAtTime(.0001,time);gain.gain.exponentialRampToValueAtTime(.085,time+.026);
      gain.gain.exponentialRampToValueAtTime(.0001,time+.26);
      oscillator.connect(gain);gain.connect(ctx.destination);
      oscillator.start(time);oscillator.stop(time+.28);
      oscillator.onended=()=>{oscillator.disconnect();gain.disconnect();};
    });
  };
  try{if(ctx.state==='running')chime();else void ctx.resume().then(chime).catch(()=>{});}catch{/* Silent fallback if the browser blocks sound. */}
}
