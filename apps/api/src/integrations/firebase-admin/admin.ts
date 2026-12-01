import admin from 'firebase-admin';

if (!admin.apps.length) {
  admin.initializeApp({
    projectId: process.env.FIREBASE_PROJECT_ID || 'studio-1186001190-d08bc',
  });
}

export const firebaseAdmin = admin;
