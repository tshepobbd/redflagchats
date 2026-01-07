// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
// Note: Analytics is not imported as it's not supported in extensions

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyDy5otIqfsY31Z7ZQ-XyfLVVqjAgsxZqd4",
  authDomain: "redflagchats.firebaseapp.com",
  projectId: "redflagchats",
  storageBucket: "redflagchats.firebasestorage.app",
  messagingSenderId: "17420634642",
  appId: "1:17420634642:web:36d6b1c00da58a866566cb",
  measurementId: "G-REVEEYL9E5"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firebase services
const auth = getAuth(app);
const db = getFirestore(app);

// Set persistence for Chrome extension context
// Firebase Auth will persist the user session
auth.setPersistence = auth.setPersistence || (() => Promise.resolve());

// Initialize Analytics (skip in extension context - not supported)
let analytics = null;
// Analytics is not supported in browser extensions, so we skip it
// This prevents the CSP and analytics errors

export { app, auth, db, analytics, GoogleAuthProvider };

