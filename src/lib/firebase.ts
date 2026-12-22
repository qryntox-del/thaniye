import { initializeApp, getApps } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { initializeAuth, inMemoryPersistence } from "firebase/auth";

import { configureAppCheck } from './firebaseAppCheck';

import { firebaseConfig } from './firebaseConfig';

const app = getApps().find(existing => existing.name === '[DEFAULT]') ?? initializeApp(firebaseConfig);
configureAppCheck(app);

// The default app serves public records and the memory-only admin sign-in.
// Customer authentication lives on a separate named Firebase app.
export const auth = initializeAuth(app, { persistence: inMemoryPersistence });
export const db = getFirestore(app);
export default app;
