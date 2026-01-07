import React, { createContext, useContext, useEffect, useState } from "react";
import { signInWithCustomToken, signOut as firebaseSignOut, onAuthStateChanged } from "firebase/auth";
import { auth } from "../lib/firebase";

const AuthContext = createContext({
  user: null,
  loading: true,
  signInWithGoogle: async () => {},
  signOut: async () => {},
  getToken: async () => null,
});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Check Chrome storage for existing user
    if (typeof chrome !== "undefined" && chrome.storage) {
      chrome.storage.local.get(["user", "firebaseUser"], (result) => {
        if (result.firebaseUser) {
          setUser(result.firebaseUser);
        } else if (result.user) {
          // Convert Chrome Identity user to our format
          setUser({
            uid: result.user.id || result.user.email,
            email: result.user.email,
            displayName: result.user.name,
            photoURL: result.user.picture,
          });
        }
        setLoading(false);
      });
    } else {
      setLoading(false);
    }

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        const userData = {
          uid: firebaseUser.uid,
          email: firebaseUser.email,
          displayName: firebaseUser.displayName,
          photoURL: firebaseUser.photoURL,
        };
        if (typeof chrome !== "undefined" && chrome.storage) {
          chrome.storage.local.set({ firebaseUser: userData });
        }
        setUser(userData);
      }
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  const signInWithGoogle = async () => {
    try {
      console.log("[AUTH] Starting Google sign in via Chrome Identity...");
      
      return new Promise((resolve, reject) => {
        chrome.runtime.sendMessage({ action: "signIn" }, async (response) => {
          if (chrome.runtime.lastError) {
            console.error("[AUTH] Chrome message error:", chrome.runtime.lastError);
            reject(new Error(chrome.runtime.lastError.message));
            return;
          }

          if (response && response.error) {
            console.error("[AUTH] Sign-in error from background:", response.error);
            reject(new Error(response.error));
            return;
          }

          if (!response || !response.user) {
            reject(new Error("No user data received"));
            return;
          }

          // Store user info
          const userData = {
            uid: response.user.id || response.user.email,
            email: response.user.email,
            displayName: response.user.name,
            photoURL: response.user.picture,
          };

          if (typeof chrome !== "undefined" && chrome.storage) {
            chrome.storage.local.set({ user: response.user });
          }

          setUser(userData);
          resolve(userData);

          // Try to get Firebase token in background (non-blocking)
          try {
            await getFirebaseToken();
          } catch (error) {
            console.warn("[AUTH] Could not get Firebase token, using OAuth token:", error);
          }
        });
      });
    } catch (error) {
      console.error("[AUTH] Sign in error:", error);
      throw error;
    }
  };

  const getFirebaseToken = async () => {
    try {
      // Get OAuth token
      const oauthToken = await new Promise((resolve, reject) => {
        chrome.identity.getAuthToken({ interactive: false }, (token) => {
          if (chrome.runtime.lastError || !token) {
            reject(new Error(chrome.runtime.lastError?.message || "No OAuth token"));
            return;
          }
          resolve(token);
        });
      });

      // Try to exchange for Firebase custom token via backend
      const API_BASE_URL = "https://xm1yhth057.execute-api.us-east-1.amazonaws.com";
      
      try {
        const response = await fetch(`${API_BASE_URL}/api/exchange-oauth-token`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            oauthToken: oauthToken,
            email: user?.email,
          }),
        });

        if (response.ok) {
          const data = await response.json();
          if (data.customToken) {
            await signInWithCustomToken(auth, data.customToken);
            console.log("[AUTH] Signed in with Firebase");
          }
        }
      } catch (error) {
        // Endpoint might not exist - that's okay, we'll use OAuth token directly
        console.log("[AUTH] Token exchange endpoint not available, using OAuth token");
      }
    } catch (error) {
      console.warn("[AUTH] Could not get Firebase token:", error);
    }
  };

  const signOut = async () => {
    try {
      // Sign out from Firebase if signed in
      if (auth.currentUser) {
        await firebaseSignOut(auth);
      }
      
      // Revoke Chrome Identity token
      if (typeof chrome !== "undefined" && chrome.identity) {
        chrome.identity.getAuthToken({ interactive: false }, (token) => {
          if (token && chrome.identity.removeCachedAuthToken) {
            chrome.identity.removeCachedAuthToken({ token: token });
          }
        });
      }
      
      // Clear Chrome storage
      if (typeof chrome !== "undefined" && chrome.storage) {
        chrome.storage.local.remove(["user", "firebaseUser"]);
      }
      
      setUser(null);
      console.log("[AUTH] Sign out successful");
    } catch (error) {
      console.error("[AUTH] Sign out error:", error);
      throw error;
    }
  };

  const getToken = async () => {
    // Try Firebase ID token first
    if (auth.currentUser) {
      try {
        return await auth.currentUser.getIdToken();
      } catch (error) {
        console.warn("[AUTH] Failed to get Firebase token, using OAuth token");
      }
    }
    
    // Fallback: Get OAuth token from Chrome Identity
    return new Promise((resolve, reject) => {
      if (typeof chrome === "undefined" || !chrome.identity) {
        reject(new Error("Chrome Identity API not available"));
        return;
      }
      
      chrome.identity.getAuthToken({ interactive: false }, (token) => {
        if (chrome.runtime.lastError || !token) {
          reject(new Error(chrome.runtime.lastError?.message || "Not authenticated"));
          return;
        }
        resolve(token);
      });
    });
  };

  const value = {
    user,
    loading,
    signInWithGoogle,
    signOut,
    getToken,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
