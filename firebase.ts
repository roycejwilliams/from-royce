"use client"
// Admin-only Firebase client. Only the sign-in/editor modules (/post, /work/new)
// import this file, so public pages never download or initialize Firebase.
import { initializeApp, getApps, getApp } from "firebase/app";
import { getStorage, FirebaseStorage } from "firebase/storage";
import {
  Auth,
  getAuth,
  initializeAuth,
  indexedDBLocalPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
} from "firebase/auth";

// Firebase configuration
const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

let auth: Auth | undefined;
let storage: FirebaseStorage | undefined;

if (typeof window !== "undefined") {
  const existing = getApps().length > 0;
  const app = existing ? getApp() : initializeApp(firebaseConfig);
  // Same persistence order getAuth() uses, but without the popup/redirect
  // resolver: sign-in is email + password only, so the auth iframe and gapi
  // loader are never needed. On a re-evaluation (dev hot reload) the app and
  // its auth instance already exist, and getAuth returns that instance.
  auth = existing
    ? getAuth(app)
    : initializeAuth(app, {
        persistence: [indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence],
      });
  storage = getStorage(app);
}

// Export Firebase services
export { storage, auth };
