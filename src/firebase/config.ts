import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

/**
 * CampusMitra Firebase & Prototype Configuration
 * 
 * DEMO_MODE flag:
 * When true, allows instant demo login using pre-registered emails and OTP "123456".
 */
export const DEMO_MODE = true;
export const DEMO_OTP = "123456";

// Firebase environment configuration
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyPrototypeDummyKeyForCampusMitra12345",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "campusmitra-prototype.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "campusmitra-prototype",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "campusmitra-prototype.appspot.com",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "123456789012",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:123456789012:web:abcdef123456",
};

// Check if valid Firebase credentials are provided
export const hasLiveFirebaseConfig = Boolean(
  import.meta.env.VITE_FIREBASE_API_KEY && 
  import.meta.env.VITE_FIREBASE_PROJECT_ID &&
  !import.meta.env.VITE_FIREBASE_API_KEY.includes("Dummy")
);

const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
