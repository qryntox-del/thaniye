import {createUserWithEmailAndPassword,signInWithEmailAndPassword,EmailAuthProvider,linkWithCredential,sendEmailVerification,sendPasswordResetEmail,signOut,GoogleAuthProvider,signInWithPopup,linkWithPopup,signInWithRedirect,getRedirectResult,signInWithCredential,browserPopupRedirectResolver,type User,type UserCredential} from 'firebase/auth';
import {doc,getDocFromServer} from 'firebase/firestore';
import {customerServices,chooseCustomerPersistence,rememberVerifiedProfile,isEmailCustomer,readCustomer} from './customerStore';
import {isDurable,type SessionMode} from './sessionPersistence';
import {setRememberDevice,setSessionOnlyDevice} from './rememberDevice';
import {googleRedirectEnabled,preferMobileGoogleRedirect,markGoogleRedirect,readGoogleRedirect,clearGoogleRedirect,redirectMode,type RedirectMode} from './googleRedirect';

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
export async function assertCustomerAccount(user:User){
  const {auth,db}=await authReady();
  let timer:ReturnType<typeof setTimeout>|undefined;
  const timeout=new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(new Error('Your saved profile could not be loaded in time. Please retry your connection.')),12000);});
  const snap=await Promise.race([getDocFromServer(doc(db,'admins',user.uid)),timeout]).finally(()=>clearTimeout(timer));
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
  await assertCustomerAccount(result.user);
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
  // Authentication alone is not sufficient: never expose a staff session
  // in the customer UI, even briefly while checking its role.
  try{await assertCustomerAccount(result.user);}
  catch(error){
    if(auth.currentUser?.uid===result.user.uid)await signOut(auth).catch(()=>{});
    throw error;
  }
  rememberVerifiedProfile(mode);
  return {user:result.user,durable:isDurable(mode)};
}
// A duplicate on fresh signup may be a previously interrupted onboarding.
// Only try the supplied password, never merge by email or phone. A legacy
// profile must be linked to its own UID and is never switched automatically.
export async function startOrResumeEmailAccount(email:string,password:string,remember:boolean,legacyUid:string|null){
  try{
    const result=await registerEmailAccount(email,password,remember,legacyUid);
    return {...result,resumed:false};
  }catch(error){
    const code=(error as {code?:string})?.code;
    if(legacyUid||!(code==='auth/email-already-in-use'||code==='auth/credential-already-in-use'))throw error;
    // loginEmailAccount independently checks that there is no legacy profile,
    // that the password authenticates, and that this UID is not a staff UID.
    try{
      const result=await loginEmailAccount(email,password,remember);
      return {...result,resumed:true};
    }catch(loginError){
      const loginCode=(loginError as {code?:string})?.code;
      if(['auth/invalid-credential','auth/invalid-login-credentials','auth/wrong-password','auth/user-not-found'].includes(loginCode??'')){
        throw new Error('Use your existing customer password.');
      }
      throw loginError;
    }
  }
}
// Firebase always handles the Google credentials. Mobile uses a full-page
// redirect only when the helper is served on the app's own HTTPS origin.
// Legacy linking remains popup-only so an existing UID cannot be replaced.
export async function loginGoogleAccount(remember:boolean,expectedLegacyUid:string|null){
  const {auth}=await authReady();
  const previous=auth.currentUser;
  if(previous&&!previous.isAnonymous)throw new Error('Please sign out and start a new customer session.');
  if(expectedLegacyUid&&(!previous?.isAnonymous||previous.uid!==expectedLegacyUid))throw new Error('Session changed.');
  if(previous&&!expectedLegacyUid&&await readCustomer(previous))throw new Error('Link your existing profile from your dashboard.');
  const mode=await chooseCustomerPersistence(auth,remember);
  if(auth.currentUser?.uid!==previous?.uid)throw new Error('Session changed.');
  const provider=new GoogleAuthProvider();
  provider.setCustomParameters({prompt:'select_account'});
  const redirectAllowed=!expectedLegacyUid&&googleRedirectEnabled(auth.app.options.authDomain)&&redirectMode(mode);
  async function redirect(chosen:RedirectMode){
    if(!markGoogleRedirect(chosen))throw new Error('Google sign-in needs your regular browser or email sign-in.');
    // Set only the persistence preference before navigation, not an authenticated
    // marker. Shared-device selection must remain session-only on return.
    if(isDurable(chosen))setRememberDevice();else setSessionOnlyDevice();
    try{return await signInWithRedirect(auth,provider,browserPopupRedirectResolver);}
    catch(error){clearGoogleRedirect();throw error;}
  }
  if(redirectAllowed&&preferMobileGoogleRedirect()){
    // If sessionStorage is blocked, preserve the existing popup/email path.
    if(markGoogleRedirect(mode)){clearGoogleRedirect();return await redirect(mode);}
  }
  let result:UserCredential;
  try{
    result=expectedLegacyUid
      ? await linkWithPopup(previous!,provider,browserPopupRedirectResolver)
      : await signInWithPopup(auth,provider,browserPopupRedirectResolver);
  }catch(error){
    // Deliberate cancellation is not retried. Never redirect a legacy link.
    if(redirectAllowed&&(error as {code?: string})?.code==='auth/popup-blocked'&&markGoogleRedirect(mode)){
      clearGoogleRedirect();return await redirect(mode);
    }
    throw error;
  }
  return acceptGoogleResult(result,expectedLegacyUid,mode);
}
async function acceptGoogleResult(result:UserCredential,expectedLegacyUid:string|null,mode:SessionMode|null){
  const {auth}=await authReady();
  const uid=result.user.uid;
  if(auth.currentUser?.uid!==uid||(expectedLegacyUid&&uid!==expectedLegacyUid))throw new Error('Session changed.');
  try{
    await assertCustomerAccount(result.user);
    // A linked account can retain its anonymous session's provider claim.
    // Establish Google authentication only after the link actually succeeded.
    if(expectedLegacyUid&&(await result.user.getIdTokenResult()).signInProvider!=='google.com'){
      const credential=GoogleAuthProvider.credentialFromResult(result);
      if(!credential)throw new Error('Sign in again using the linked Google account.');
      result=await signInWithCredential(auth,credential);
      if(result.user.uid!==uid||auth.currentUser?.uid!==uid)throw new Error('Session changed.');
    }
    const token=await result.user.getIdTokenResult(true);
    if(token.signInProvider!=='google.com'||token.claims.email_verified!==true||!result.user.emailVerified||!result.user.email)
      throw new Error('Google could not confirm a verified email.');
    if(auth.currentUser?.uid!==uid)throw new Error('Session changed.');
  }catch(error){
    // Do not accept an unauthorized or uncertain identity. Never erase a
    // linked account or its data; a successful link can be recovered by Google.
    if(auth.currentUser?.uid===uid&&!expectedLegacyUid)await signOut(auth).catch(()=>{});
    throw error;
  }
  rememberVerifiedProfile(mode);
  return {user:result.user,durable:isDurable(mode)};
}

// A singleton per page shares the result across React Strict Mode/remounts.
// The marker is only a UX hint, not authorization; Firebase must supply a
// successful credential and the same existing verification/role checks run.
let redirectCompletion:Promise<{returned:boolean;error?:unknown}>|undefined;
export function finishPendingGoogleRedirect(){
  if(redirectCompletion)return redirectCompletion;
  const mode=readGoogleRedirect();
  if(!mode)return Promise.resolve({returned:false} as {returned:boolean;error?:unknown});
  redirectCompletion=(async()=>{
    try{
      const {auth}=await authReady();
      if(!googleRedirectEnabled(auth.app.options.authDomain))throw new Error('Google sign-in needs your regular browser or email sign-in.');
      const result=await getRedirectResult(auth,browserPopupRedirectResolver);
      if(!result)throw new Error('Google sign-in did not finish. Please try again.');
      await acceptGoogleResult(result,null,mode);
      return {returned:true};
    }catch(error){return {returned:true,error};}
    finally{clearGoogleRedirect();}
  })();
  return redirectCompletion;
}

export async function sendCustomerVerification(uid:string){
  const {auth}=await authReady();
  const user=auth.currentUser;
  if(!user||user.uid!==uid||!isEmailCustomer(user))throw new Error('Session changed.');
  if(user.emailVerified)return 'already-verified' as const;
  await sendEmailVerification(user);
  return 'requested' as const;
}
export async function refreshCustomerVerification(uid:string){
  const {auth}=await authReady();
  const user=auth.currentUser;
  if(!user||user.uid!==uid||!isEmailCustomer(user))throw new Error('Session changed.');
  await user.reload();
  if(auth.currentUser?.uid!==uid)throw new Error('Session changed.');
  // No forced token refresh or private database read while still unverified.
  // Only a verified token plus a fresh role check permits profile access.
  if(!user.emailVerified)return user;
  await user.getIdToken(true);
  const current=auth.currentUser;
  if(!current||current.uid!==uid)throw new Error('Session changed.');
  await assertCustomerAccount(current);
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
