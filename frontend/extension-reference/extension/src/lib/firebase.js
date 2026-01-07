// Firebase configuration for Chrome extension
import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyC0zqZZYyLHK_dOrsofJI-Rb_ooKfnxIb0",
  authDomain: "clipforge-d3245.firebaseapp.com",
  projectId: "clipforge-d3245",
  storageBucket: "clipforge-d3245.firebasestorage.app",
  messagingSenderId: "66328600272",
  appId: "1:66328600272:web:3055d683b7fc1b18ca48d5",
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
const db = getFirestore(app);

export { app, auth, googleProvider, db };

