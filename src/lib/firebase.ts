import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getDatabase } from 'firebase/database';
import firebaseConfigJson from '../../firebase-applet-config.json';

interface FirebaseAppletConfig {
  projectId: string;
  appId: string;
  apiKey: string;
  authDomain: string;
  databaseURL?: string;
  messagingSenderId: string;
  measurementId?: string;
}

const firebaseConfig: FirebaseAppletConfig = firebaseConfigJson;

const resolvedDatabaseUrl =
  (import.meta.env.VITE_FIREBASE_DATABASE_URL as string | undefined)?.trim() ||
  firebaseConfig.databaseURL?.trim() ||
  `https://${firebaseConfig.projectId}-default-rtdb.firebaseio.com`;

const app = initializeApp({
  projectId: firebaseConfig.projectId,
  appId: firebaseConfig.appId,
  apiKey: firebaseConfig.apiKey,
  authDomain: firebaseConfig.authDomain,
  messagingSenderId: firebaseConfig.messagingSenderId,
  databaseURL: resolvedDatabaseUrl,
});

export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
export const rtdb = getDatabase(app, resolvedDatabaseUrl);

export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const FIREBASE_RTDB_URL = resolvedDatabaseUrl;
