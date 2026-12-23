// Preference and welcome markers only: Firebase owns all authentication data.
// Never save a UID, phone number, Care ID, profile or token in custom storage.
export const REMEMBER_KEY='thaniye:remember-private-device:v1';
const WELCOME_KEY='thaniye:welcome-shown:v2';

// If the optional preference storage is blocked, remember the user's choice
// for this running page. It is only a UI preference, not a credential.
let volatilePreference:string|null|undefined;
function getPreference():string|null {
  if(volatilePreference!==undefined)return volatilePreference;
  try{return localStorage.getItem(REMEMBER_KEY);}catch{return null;}
}
function writePreference(value:string|null):void {
  try{
    if(value===null)localStorage.removeItem(REMEMBER_KEY);
    else localStorage.setItem(REMEMBER_KEY,value);
    volatilePreference=localStorage.getItem(REMEMBER_KEY)===value?undefined:value;
  }catch{volatilePreference=value;}
}
export function remembersDevice():boolean {
  return getPreference()==='1';
}
export function sessionOnlyDevice():boolean {
  return getPreference()==='0';
}
// A missing preference is NOT evidence that Firebase has no saved LOCAL user.
// Firebase's SESSION persistence does not migrate a session-only credential
// into LOCAL on initialization; explicit shared-device choice remains restricted.
export function customerPersistenceOrder<T>(local:T,indexed:T,session:T,memory:T):T[]{
  return sessionOnlyDevice()
    ? [session,memory]
    : [local,indexed,session,memory];
}
export function storageUsable(kind:'localStorage'|'sessionStorage'):boolean {
  try{
    const storage=window[kind];
    const key='thaniye:storage-check:'+Math.random().toString(36).slice(2);
    storage.setItem(key,'1');
    const ok=storage.getItem(key)==='1';
    storage.removeItem(key);
    return ok;
  }catch{return false;}
}
export function setRememberDevice():void {
  writePreference('1');
}
export function setSessionOnlyDevice():void {
  writePreference('0');
}
export function clearRememberDevice():void {
  writePreference(null);
}
export function markReturningDevice():void {
  try{localStorage.setItem(WELCOME_KEY,'1');}catch{/* Optional UX marker only. */}
}
// Only show the automatic welcome form once per storage context. Never use
// this marker to grant account access; Firebase plus the server remain the gate.
export function claimFirstWelcome():boolean {
  try{
    if(localStorage.getItem(WELCOME_KEY)==='1'||getPreference()!==null)return false;
    localStorage.setItem(WELCOME_KEY,'1');
    return localStorage.getItem(WELCOME_KEY)==='1';
  }catch{return false;}
}
