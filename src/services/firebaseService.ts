import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, User } from 'firebase/auth';
import { initializeFirestore, getFirestore, disableNetwork, enableNetwork, setLogLevel, doc, getDocFromServer } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

// Silence verbose internal Firebase SDK console logs
try {
  setLogLevel('silent');
} catch {}

let isQuotaExceededFlag = false;
let quotaExceededTimestamp = 0;

export const checkIsQuotaExceeded = (): boolean => {
  // If flagged, auto-reset after 10 minutes so users aren't permanently locked out
  if (isQuotaExceededFlag && Date.now() - quotaExceededTimestamp > 10 * 60 * 1000) {
    clearQuotaFlag();
  }
  return isQuotaExceededFlag;
};

export const clearQuotaFlag = () => {
  isQuotaExceededFlag = false;
  quotaExceededTimestamp = 0;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem('lyria_firestore_quota_date');
      localStorage.removeItem('lyria_firestore_quota_time');
    }
  } catch {}
  enableFirestoreNetwork();
};

export const markQuotaExceeded = () => {
  if (!isQuotaExceededFlag) {
    isQuotaExceededFlag = true;
    quotaExceededTimestamp = Date.now();
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('lyria_firestore_quota_date', new Date().toDateString());
        localStorage.setItem('lyria_firestore_quota_time', String(quotaExceededTimestamp));
      }
    } catch {}
    disableFirestoreNetwork();
  }
};

// Global Console Error Interceptor for genuine Firebase Quota exhaustion
if (typeof window !== 'undefined') {
  const originalConsoleError = console.error;
  console.error = (...args: any[]) => {
    const errorStr = args.map(a => {
      if (typeof a === 'object' && a !== null) {
        try {
          return (a as any).message || (a as any).code || JSON.stringify(a);
        } catch {
          return String(a);
        }
      }
      return String(a);
    }).join(' ');

    // Only flag true resource exhaustion, NOT routine network requests or domain mentions
    if (
      errorStr.includes('resource-exhausted') ||
      errorStr.includes('Quota limit exceeded') ||
      errorStr.includes('Free daily write units per project exceeded')
    ) {
      markQuotaExceeded();
      console.warn('[Firestore Engine] Write quota limit encountered. Switching persistence to IndexedDB and Server Vault.');
      return;
    }

    // Suppress known Firebase Auth internal assertion bug when user closes popup or concurrent requests occur
    if (
      errorStr.includes('Pending promise was never set') ||
      errorStr.includes('auth/cancelled-popup-request') ||
      errorStr.includes('auth/popup-closed-by-user')
    ) {
      console.warn('[Firebase Auth Engine] Suppressed popup cancellation notice:', errorStr);
      return;
    }

    originalConsoleError.apply(console, args);
  };
}

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

// Add Google Drive, Google Picker & Profile Scopes
googleProvider.addScope('https://www.googleapis.com/auth/drive');
googleProvider.addScope('https://www.googleapis.com/auth/drive.file');
googleProvider.addScope('https://www.googleapis.com/auth/drive.metadata.readonly');
googleProvider.addScope('https://www.googleapis.com/auth/drive.appdata');
googleProvider.addScope('https://www.googleapis.com/auth/drive.readonly');

// Configure Google provider with custom parameters if needed
if ((firebaseConfig as any).oAuthClientId) {
  googleProvider.setCustomParameters({
    client_id: (firebaseConfig as any).oAuthClientId
  });
}

const firestoreDatabaseId: string | undefined = (firebaseConfig as any).firestoreDatabaseId;

let firestoreDb: any;
try {
  firestoreDb = firestoreDatabaseId 
    ? initializeFirestore(app, { experimentalAutoDetectLongPolling: true, ignoreUndefinedProperties: true }, firestoreDatabaseId)
    : initializeFirestore(app, { experimentalAutoDetectLongPolling: true, ignoreUndefinedProperties: true });
} catch {
  try {
    firestoreDb = firestoreDatabaseId 
      ? getFirestore(app, firestoreDatabaseId) 
      : getFirestore(app);
  } catch (err) {
    console.warn('[Firebase] Fallback initialization warning:', err);
    firestoreDb = getFirestore(app);
  }
}

let isNetworkDisabled = false;
let networkTransitionPromise: Promise<void> | null = null;

export const disableFirestoreNetwork = () => {
  if (isNetworkDisabled) return;
  isNetworkDisabled = true;
  try {
    if (firestoreDb) {
      networkTransitionPromise = disableNetwork(firestoreDb).catch(() => {});
    }
  } catch {}
};

export const enableFirestoreNetwork = () => {
  if (!isNetworkDisabled) return;
  isNetworkDisabled = false;
  try {
    if (firestoreDb) {
      const prev = networkTransitionPromise || Promise.resolve();
      networkTransitionPromise = prev.then(() => enableNetwork(firestoreDb)).catch(() => {});
    }
  } catch {}
};

// Check quota on startup
if (checkIsQuotaExceeded()) {
  disableFirestoreNetwork();
}

export const db = firestoreDb;
export const configuredFirestoreDatabaseId = firestoreDatabaseId;

let connectionChecked = false;
export async function testConnection(): Promise<void> {
  if (connectionChecked || checkIsQuotaExceeded()) return;
  connectionChecked = true;
  try {
    await getDocFromServer(doc(firestoreDb, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
if (typeof window !== 'undefined') {
  setTimeout(() => { void testConnection(); }, 250);
}

let activeAuthPromise: Promise<any> | null = null;

/**
 * Safe wrapper around Firebase Auth signInWithPopup.
 * Deduplicates in-flight popup requests (preventing 'auth/cancelled-popup-request'
 * and the internal '@firebase/auth: Pending promise was never set' assertion bug)
 * and gracefully returns null on user popup dismissal or cancellation.
 */
export const safeSignInWithPopup = async (authInstance: any = auth, provider: any = googleProvider): Promise<any> => {
  if (activeAuthPromise) {
    return activeAuthPromise;
  }

  activeAuthPromise = (async () => {
    try {
      const result = await signInWithPopup(authInstance, provider);
      return result;
    } catch (err: any) {
      const code = err?.code || '';
      const message = err?.message || String(err);

      // Benign user cancellations, popup closures, or sdk race conditions
      if (
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request' ||
        code === 'auth/popup-blocked' ||
        code.includes('cancelled-popup-request') ||
        code.includes('popup-closed-by-user') ||
        message.includes('Pending promise was never set') ||
        message.includes('popup-closed-by-user') ||
        message.includes('cancelled-popup-request')
      ) {
        console.warn('[Firebase Auth] User closed or dismissed authentication popup.');
        return null;
      }
      throw err;
    } finally {
      activeAuthPromise = null;
    }
  })();

  return activeAuthPromise;
};

export { signInWithPopup, signOut, GoogleAuthProvider };
export type { User };
