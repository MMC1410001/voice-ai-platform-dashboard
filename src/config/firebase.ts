// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// Values can be overridden via environment variables in .env file
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "REDACTED",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "your-service.example.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "test-364ff",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "test-364ff.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "+91 90000 00000",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:+91 90000 00000:web:3f67f0740db80ae0ff9126"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firebase Auth
export const auth = getAuth(app);

// Google Auth Provider
export const googleProvider = new GoogleAuthProvider();

export default app;
