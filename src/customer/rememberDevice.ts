// Only a non-identifying preference is stored here. Firebase manages the actual
// authenticated credentials; never copy profile, phone or history into storage.
export const REMEMBER_KEY='thaniye:remember-private-device:v1';
export function remembersDevice():boolean {
  try{return localStorage.getItem(REMEMBER_KEY)==='1';}catch{return false;}
}
export function setRememberDevice():void {
  localStorage.setItem(REMEMBER_KEY,'1');
  if(!remembersDevice())throw new Error('Browser storage is unavailable.');
}
export function clearRememberDevice():void {
  try{localStorage.removeItem(REMEMBER_KEY);}catch{/* Browser storage may be disabled. */}
}
