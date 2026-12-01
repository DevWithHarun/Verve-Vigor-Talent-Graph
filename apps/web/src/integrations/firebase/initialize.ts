'use client';

import { firebaseConfig } from '@/integrations/firebase/config';
import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore, initializeFirestore } from 'firebase/firestore';

export function initializeFirebase(): { firebaseApp: FirebaseApp } {
  let firebaseApp: FirebaseApp;
  if (!getApps().length) {
    const hasAppHostingDefaults =
      typeof globalThis !== 'undefined'
      && !!(globalThis as Record<string, unknown>)['__FIREBASE_DEFAULTS__'];

    if (hasAppHostingDefaults) {
      try {
        firebaseApp = initializeApp();
      } catch (error) {
        console.warn('Firebase App Hosting init failed. Falling back to config object.', error);
        firebaseApp = initializeApp(firebaseConfig);
      }
    } else {
      firebaseApp = initializeApp(firebaseConfig);
    }
  } else {
    firebaseApp = getApp();
  }

  return { firebaseApp };
}

export function getSdks(firebaseApp: FirebaseApp) {
  let firestore;
  try {
    firestore = initializeFirestore(firebaseApp, { experimentalForceLongPolling: true });
  } catch {
    firestore = getFirestore(firebaseApp);
  }

  return {
    firebaseApp,
    auth: getAuth(firebaseApp),
    firestore,
  };
}
