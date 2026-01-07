const path = require("path");
const dotenv = require("dotenv");

// Load .env from project root
dotenv.config({ path: path.join(__dirname, "..", "..", ".env") });

module.exports = {
  port: process.env.PORT || 3000,
  nodeEnv: process.env.NODE_ENV || "development",
  
  // DodoPayments - HARDCODED
  dodoPayments: {
    webhookKey: "whsec_GpLaQ9mLsfagaxxlg3spO5T0tdsdQCbg", // Hardcoded webhook signing secret
    bearerToken: "6Mw7k4lFEAuH-tIV.5-uhfJirfMwRXh_4pPhHmmDEElQBeLFavDWNeWNCyuMULD7F", // Updated bearer token
    environment: "live_mode",
  },
  
  // OpenAI - HARDCODED (replace with your actual key)
  openai: {
    apiKey: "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", // TODO: Replace with actual OpenAI API key
  },
  
  // Firebase - HARDCODED
  firebase: {
    projectId: "redflagchats",
    // Private key will be set in firebase.js hardcoded config
    privateKey: null, // Set in firebase.js
    clientEmail: "firebase-adminsdk-fbsvc@redflagchats.iam.gserviceaccount.com",
    // Client config (for reference)
    apiKey: "AIzaSyDy5otIqfsY31Z7ZQ-XyfLVVqjAgsxZqd4",
    authDomain: "redflagchats.firebaseapp.com",
    storageBucket: "redflagchats.firebasestorage.app",
    messagingSenderId: "17420634642",
    appId: "1:17420634642:web:36d6b1c00da58a866566cb",
  },
  
  // CloudFront - HARDCODED
  cloudfront: {
    imagesDomain: "d1ez1wolac9uyj.cloudfront.net", // Hardcoded CloudFront domain for images
  },
};

