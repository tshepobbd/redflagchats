const express = require("express");
const admin = require("../config/firebase");

const router = express.Router();

/**
 * Exchange Google OAuth access token for Firebase custom token
 * This allows Chrome extensions to authenticate with Firebase
 */
router.post("/exchange-oauth-token", async (req, res) => {
  try {
    const { oauthToken, email } = req.body;

    if (!oauthToken) {
      return res.status(400).json({ error: "OAuth token is required" });
    }

    if (!admin.apps.length) {
      console.error("[AUTH] Firebase not initialized - check environment variables");
      console.error("[AUTH] FIREBASE_PROJECT_ID:", process.env.FIREBASE_PROJECT_ID ? "Set" : "Missing");
      console.error("[AUTH] FIREBASE_CLIENT_EMAIL:", process.env.FIREBASE_CLIENT_EMAIL ? "Set" : "Missing");
      console.error("[AUTH] FIREBASE_PRIVATE_KEY:", process.env.FIREBASE_PRIVATE_KEY ? "Set" : "Missing");
      return res.status(503).json({ 
        error: "Firebase not initialized",
        message: "Firebase Admin SDK failed to initialize. Check Lambda environment variables and CloudWatch logs."
      });
    }

    console.log("[AUTH] Exchanging OAuth token for Firebase custom token");

    // Verify the OAuth token with Google and get user info
    const userInfoResponse = await fetch(
      `https://www.googleapis.com/oauth2/v2/userinfo?access_token=${oauthToken}`
    );

    if (!userInfoResponse.ok) {
      return res.status(401).json({ error: "Invalid OAuth token" });
    }

    const googleUser = await userInfoResponse.json();
    console.log("[AUTH] Google user verified:", googleUser.email);

    // Get or create Firebase user
    // Use a deterministic UID based on email to avoid permission issues
    // This creates a consistent UID for the same email without needing getUserByEmail
    const deterministicUid = `google_${Buffer.from(googleUser.email).toString('base64').replace(/[^a-zA-Z0-9]/g, '_')}`;
    
    let firebaseUser;
    try {
      // Try to get existing user by UID
      firebaseUser = await admin.auth().getUser(deterministicUid);
      console.log("[AUTH] Existing Firebase user found:", firebaseUser.uid);
      
      // Update user info if needed
      if (firebaseUser.displayName !== googleUser.name || firebaseUser.photoURL !== googleUser.picture) {
        firebaseUser = await admin.auth().updateUser(deterministicUid, {
          displayName: googleUser.name,
          photoURL: googleUser.picture,
          emailVerified: true,
        });
        console.log("[AUTH] Firebase user updated:", firebaseUser.uid);
      }
    } catch (error) {
      if (error.code === "auth/user-not-found") {
        // Create new Firebase user
        try {
          firebaseUser = await admin.auth().createUser({
            uid: deterministicUid,
            email: googleUser.email,
            displayName: googleUser.name,
            photoURL: googleUser.picture,
            emailVerified: true,
          });
          console.log("[AUTH] New Firebase user created:", firebaseUser.uid);
        } catch (createError) {
          // If creation fails due to permissions, provide helpful error
          if (createError.code === "auth/internal-error" || createError.message.includes("permission")) {
            throw new Error(
              "Firebase service account needs permissions. " +
              "Go to https://console.cloud.google.com/iam-admin/iam?project=redflagchats " +
              "and grant 'Service Usage Consumer' role to the service account, " +
              "then enable Identity Toolkit API at https://console.cloud.google.com/apis/library/identitytoolkit.googleapis.com?project=redflagchats"
            );
          }
          throw createError;
        }
      } else {
        throw error;
      }
    }

    // Create Firebase custom token
    const customToken = await admin.auth().createCustomToken(firebaseUser.uid);
    console.log("[AUTH] Custom token created for user:", firebaseUser.uid);

    // Create subscription for first-time users
    const db = admin.firestore();
    const subscriptionRef = db.collection("Subscriptions").doc(firebaseUser.uid);
    const subscriptionDoc = await subscriptionRef.get();

    if (!subscriptionDoc.exists) {
      // First-time user - create subscription with free plan
      console.log("[AUTH] Creating subscription for first-time user:", firebaseUser.uid);
      
      const subscriptionData = {
        userID: firebaseUser.uid,
        credits: 60,
        planId: "free",
        status: "active",
        product_id: null,
        subscription_id: null,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      };

      await subscriptionRef.set(subscriptionData);
      console.log("[AUTH] Subscription created for user:", firebaseUser.uid);
    } else {
      console.log("[AUTH] Subscription already exists for user:", firebaseUser.uid);
    }

    res.json({
      success: true,
      customToken: customToken,
      user: {
        uid: firebaseUser.uid,
        email: firebaseUser.email,
        displayName: firebaseUser.displayName,
        photoURL: firebaseUser.photoURL,
      },
    });
  } catch (error) {
    console.error("[AUTH] Error exchanging token:", error);
    res.status(500).json({
      error: "Failed to exchange token",
      message: error.message,
    });
  }
});

module.exports = router;

