// This module controls presentation only; it never authorizes access or caches
// a customer name, UID, token or profile in browser storage.
export type AccountNavigationState = {label:string;ariaLabel:string;pending:boolean};
export function accountNavigationState(ready:boolean, verifiedName:string|null, unavailable:boolean, remembered:boolean):AccountNavigationState {
  if(!ready)return {label:'',ariaLabel:'Account — checking your sign-in',pending:true};
  if(verifiedName)return {label:verifiedName,ariaLabel:verifiedName+' – Customer dashboard',pending:false};
  if(unavailable||remembered)return {label:'Account',ariaLabel:'Open your account',pending:false};
  return {label:'Login',ariaLabel:'Login',pending:false};
}

const DEFAULT_NOTICE='We could not complete this step. Please try again. If the problem continues, contact the Thaniye care team.';
const CONNECTION_NOTICE='We could not connect right now. Please check your internet connection and try again.';
const ACCOUNT_NOTICE='We could not open your account right now. Please try again or contact the Thaniye care team.';
const SAVE_NOTICE='We could not confirm that your details were saved. Please try again with the same details.';
const CONTACT_NOTICE='WhatsApp support is temporarily unavailable. Please try again shortly.';

// Only explicitly reviewed public copy may leave this function. Never echo
// arbitrary SDK messages, error codes, document paths, or account identifiers.
const CODE_NOTICES:Readonly<Record<string,string>>=Object.freeze({
  'auth/too-many-requests':'Please wait a moment before trying again.',
  'auth/network-request-failed':CONNECTION_NOTICE,
  'auth/operation-not-allowed':ACCOUNT_NOTICE,
  'auth/admin-restricted-operation':ACCOUNT_NOTICE,
  'auth/user-disabled':ACCOUNT_NOTICE,
  'auth/user-token-expired':'Your session needs to be refreshed. Please try again.',
  'auth/invalid-user-token':'Your session needs to be refreshed. Please try again.',
  'auth/web-storage-unsupported':'Your browser cannot keep this sign-in. Please try again in your regular browser.',
  'auth/quota-exceeded':'Sign-in is temporarily unavailable. Please try again shortly.',
  'permission-denied':ACCOUNT_NOTICE,
  'firestore/permission-denied':ACCOUNT_NOTICE,
  'unavailable':CONNECTION_NOTICE,
  'firestore/unavailable':CONNECTION_NOTICE,
  'deadline-exceeded':CONNECTION_NOTICE,
  'firestore/deadline-exceeded':CONNECTION_NOTICE,
  'resource-exhausted':'The service is busy right now. Please try again shortly.',
});
const MESSAGE_NOTICES:Readonly<Record<string,string>>=Object.freeze({
  'Enter a valid mobile number, including the country code if outside India.':'Please enter a valid mobile number, including the country code if outside India.',
  'Check your name, mobile and gender.':'Please check your name, mobile number and gender.',
  'Sign out to use different personal details.':'These details belong to a different sign-in. Use your existing account or contact the Thaniye care team.',
  'Sign in to your own account first.':'Please sign in to your own account first.',
  'Session changed. Please try again.':'Your session changed. Please try again.',
  'Session changed.':'Your session changed. Please try again.',
  'Please log in again.':'Please sign in again.',
  'A private customer session is required.':ACCOUNT_NOTICE,
  'Please sign out and start a new customer session.':'Please use your own customer account.',
  'Firebase is not configured.':ACCOUNT_NOTICE,
  'Could not connect to Thaniye. Check your connection and retry.':CONNECTION_NOTICE,
  'Your saved profile could not be loaded in time. Please retry your connection.':CONNECTION_NOTICE,
  'Customer profile needs administrator review.':ACCOUNT_NOTICE,
  'Could not connect to Firebase. Check your internet connection and configuration, then retry.':CONNECTION_NOTICE,
  'The authentication service did not respond. Check the connection and retry.':CONNECTION_NOTICE,
  'Customer session timed out. Check that Anonymous sign-in is enabled in Firebase, then retry.':CONNECTION_NOTICE,
  'The database did not confirm the save. Check your connection and Firestore rules, then retry with the same details.':SAVE_NOTICE,
  'Request could not be saved. If you recently submitted, wait 30 seconds and retry; contact Thaniye if this persists.':'Please wait 30 seconds and try again. If the problem continues, contact Thaniye.',
  'Could not verify the official contact. Please try again.':CONTACT_NOTICE,
  'Official WhatsApp is unavailable.':CONTACT_NOTICE,
  'Reference counter requires administrator review.':DEFAULT_NOTICE,
  'Reference allocation could not finish. Please retry.':DEFAULT_NOTICE,
});
export function publicCustomerError(error:unknown):string{
  if(error&&typeof error==='object'){
    const code=(error as {code?:unknown}).code;
    if(typeof code==='string'&&Object.hasOwn(CODE_NOTICES,code))return CODE_NOTICES[code];
    const message=(error as {message?:unknown}).message;
    if(typeof message==='string'){
      if(Object.hasOwn(MESSAGE_NOTICES,message))return MESSAGE_NOTICES[message];
      if(/failed to fetch dynamically imported module|error loading dynamically imported module|importing a module script failed|failed to load module script|unable to preload css/i.test(message))return 'Please refresh Thaniye and try again.';
    }
  }
  return DEFAULT_NOTICE;
}
