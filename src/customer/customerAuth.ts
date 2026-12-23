import {createUserWithEmailAndPassword,signInWithEmailAndPassword,EmailAuthProvider,linkWithCredential,sendEmailVerification,sendPasswordResetEmail,signOut,type User} from 'firebase/auth';
import {doc,getDocFromServer} from 'firebase/firestore';
import {customerServices,chooseCustomerPersistence,rememberVerifiedProfile,isPasswordCustomer,readCustomer} from './customerStore';
import {isDurable} from './sessionPersistence';

export function validEmail(raw:string):string {
  const email=raw.trim();
  if(!email||email.length>254||!/^\S+@\S+\.\S+$/.test(email))throw new Error('Enter a valid email address.');
  return email;
}
export function validateNewPassword(password:string,confirmation:string){
  if(password.length<8||password.length>128)throw new Error('Choose a password of at least 8 characters (maximum 128).');
  if(password!==confirmation)throw new Error('The two passwords do not match.');
}
async function authReady(){
  const services=await customerServices();
  await services.auth.authStateReady();
  return services;
}
async function rejectStaff(user:User){
  const {auth,db}=await authReady();
  const snap=await getDocFromServer(doc(db,'admins',user.uid));
  if(auth.currentUser?.uid!==user.uid)throw new Error('Session changed.');
  if(snap.exists()){
    await signOut(auth);
    throw new Error('Staff account cannot be used here.');
  }
}
export async function registerEmailAccount(emailInput:string,password:string,remember:boolean,expectedLegacyUid:string|null){
  const email=validEmail(emailInput);
  const {auth}=await authReady();
  const previous=auth.currentUser;
  if(previous&&!previous.isAnonymous)throw new Error('Please sign out and start a new customer session.');
  if(expectedLegacyUid&&previous?.uid!==expectedLegacyUid)throw new Error('Session changed.');
  if(previous&&!expectedLegacyUid&&await readCustomer(previous))throw new Error('Link your existing profile from your dashboard.');
  const mode=await chooseCustomerPersistence(auth,remember);
  if(auth.currentUser?.uid!==previous?.uid)throw new Error('Session changed.');
  // Link only the current trusted anonymous UID. Do not merge by email/phone,
  // and do not sign out an anonymous owner when the target email is already used.
  let result=previous
    ? await linkWithCredential(previous,EmailAuthProvider.credential(email,password))
    : await createUserWithEmailAndPassword(auth,email,password);
  if(auth.currentUser?.uid!==result.user.uid||(previous&&previous.uid!==result.user.uid))throw new Error('Session changed.');
  if(previous&&(await result.user.getIdTokenResult()).signInProvider!=='password'){
    const linkedUid=result.user.uid;
    // Only after a successful same-UID link, establish the password-provider
    // session explicitly. Never use this as a fallback for an email collision.
    result=await signInWithEmailAndPassword(auth,email,password);
    if(result.user.uid!==linkedUid||auth.currentUser?.uid!==linkedUid)throw new Error('Session changed.');
  }
  rememberVerifiedProfile(mode);
  return {user:result.user,durable:isDurable(mode)};
}
export async function loginEmailAccount(emailInput:string,password:string,remember:boolean){
  const email=validEmail(emailInput);
  const {auth}=await authReady();
  const previous=auth.currentUser;
  if(previous&&!previous.isAnonymous)throw new Error('Please sign out and start a new customer session.');
  if(previous&&await readCustomer(previous))throw new Error('Link your existing profile from your dashboard.');
  const mode=await chooseCustomerPersistence(auth,remember);
  if(auth.currentUser?.uid!==previous?.uid)throw new Error('Session changed.');
  const result=await signInWithEmailAndPassword(auth,email,password);
  if(auth.currentUser?.uid!==result.user.uid)throw new Error('Session changed.');
  await rejectStaff(result.user);
  rememberVerifiedProfile(mode);
  return {user:result.user,durable:isDurable(mode)};
}
export async function sendCustomerVerification(uid:string){
  const {auth}=await authReady();
  const user=auth.currentUser;
  if(!user||user.uid!==uid||!isPasswordCustomer(user))throw new Error('Session changed.');
  if(!user.emailVerified)await sendEmailVerification(user);
}
export async function refreshCustomerVerification(uid:string){
  const {auth}=await authReady();
  const user=auth.currentUser;
  if(!user||user.uid!==uid||!isPasswordCustomer(user))throw new Error('Session changed.');
  await user.reload();
  await user.getIdToken(true);
  const current=auth.currentUser;
  if(!current||current.uid!==uid)throw new Error('Session changed.');
  return current;
}
export async function requestPasswordReset(emailInput:string){
  const email=validEmail(emailInput);
  const {auth}=await authReady();
  try{await sendPasswordResetEmail(auth,email);}
  catch(e){
    // Do not reveal whether an address is registered.
    if((e as {code?:string})?.code!=='auth/user-not-found')throw e;
  }
}
