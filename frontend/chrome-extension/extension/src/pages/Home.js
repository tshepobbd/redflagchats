import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { createJob } from '../services/api';
import { auth } from '../config/firebase';
import { signInWithCustomToken, signOut as firebaseSignOut, onAuthStateChanged } from 'firebase/auth';
import { API_ENDPOINTS } from '../config/api';
import FeedbackModal from '../components/FeedbackModal';
import { hasUserSubmittedFeedback } from '../services/feedbackService';

// Hardcoded red flags data (fallback)
const hardcodedRedFlags = {
    totalFlags: 5,
    severity: "High",
    flags: [
      {
        id: 1,
        type: "Manipulation",
        title: "Gaslighting Detected",
        description: "The conversation shows patterns of gaslighting where the other person denies previous statements or makes you question your own memory.",
        examples: [
          "I never said that",
          "You're remembering it wrong",
          "That's not what happened"
        ],
        psychology: "Gaslighting is a form of psychological manipulation that seeks to sow seeds of doubt in a targeted individual, making them question their own memory, perception, or sanity."
      },
      {
        id: 2,
        type: "Control",
        title: "Excessive Control Attempts",
        description: "Multiple attempts to control your behavior, decisions, or social interactions were identified.",
        examples: [
          "You shouldn't hang out with them",
          "I don't like when you do that",
          "You need to ask me first"
        ],
        psychology: "Controlling behavior often stems from insecurity and a need to maintain power in the relationship. Healthy relationships respect autonomy and boundaries."
      },
      {
        id: 3,
        type: "Emotional Abuse",
        title: "Guilt Tripping",
        description: "Patterns of making you feel guilty for setting boundaries or expressing your needs.",
        examples: [
          "If you loved me, you would...",
          "I do so much for you and you can't even...",
          "You're being selfish"
        ],
        psychology: "Guilt tripping is a manipulation tactic that uses emotional coercion to make someone feel responsible for another person's feelings or actions."
      },
      {
        id: 4,
        type: "Red Flag",
        title: "Love Bombing",
        description: "Excessive affection and attention followed by withdrawal patterns detected.",
        examples: [
          "You're perfect",
          "I've never felt this way before",
          "We're meant to be together"
        ],
        psychology: "Love bombing is an attempt to influence a person by demonstrations of attention and affection. It can be used in different ways and for different reasons, but often precedes manipulation."
      },
      {
        id: 5,
        type: "Warning",
        title: "Inconsistent Communication",
        description: "Hot and cold behavior patterns - alternating between intense attention and complete withdrawal.",
        examples: [
          "Long periods of silence after intimacy",
          "Sudden changes in communication style",
          "Unpredictable responses"
        ],
        psychology: "Inconsistent communication creates an emotional rollercoaster that can lead to anxiety and attachment issues. Healthy relationships maintain consistent, respectful communication."
      }
    ]
};

function Home() {
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [redFlags, setRedFlags] = useState(null);
  const [uploadedImages, setUploadedImages] = useState([]);
  const [error, setError] = useState(null);
  const [user, setUser] = useState(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const fileInputRef = useRef(null);
  const dropZoneRef = useRef(null);

  // Listen for Firebase auth state changes and persist to Chrome storage
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        console.log("[HOME] Firebase user signed in:", firebaseUser.email);
        const userData = {
          uid: firebaseUser.uid,
          email: firebaseUser.email,
          displayName: firebaseUser.displayName,
          photoURL: firebaseUser.photoURL,
        };
        
        // Store Firebase user in Chrome storage for persistence
        if (typeof chrome !== "undefined" && chrome.storage) {
          await chrome.storage.local.set({ 
            firebaseUser: userData,
            firebaseAuthToken: await firebaseUser.getIdToken().catch(() => null)
          });
        }
        
        setUser(userData);
        setIsSignedIn(true);

        // Check if this is a first-time sign-in (hasn't submitted feedback)
        try {
          const hasSubmitted = await hasUserSubmittedFeedback(firebaseUser.uid);
          if (!hasSubmitted) {
            console.log("[HOME] First-time user detected, showing feedback modal");
            setShowFeedbackModal(true);
          }
        } catch (error) {
          console.error("[HOME] Error checking feedback status:", error);
          // On error, show modal anyway to be safe
          setShowFeedbackModal(true);
        }
      } else {
        console.log("[HOME] Firebase user signed out");
        
        // Clear Firebase user from Chrome storage
        if (typeof chrome !== "undefined" && chrome.storage) {
          await chrome.storage.local.remove(["firebaseUser", "firebaseAuthToken"]);
        }
        
        setUser(null);
        setIsSignedIn(false);
        setShowFeedbackModal(false);
      }
    });

    return () => unsubscribe();
  }, []);

  // Check Chrome storage for existing Firebase user on mount and restore auth state
  useEffect(() => {
    const restoreAuthState = async () => {
      if (typeof chrome !== "undefined" && chrome.storage) {
        chrome.storage.local.get(["firebaseUser"], async (result) => {
          if (result.firebaseUser) {
            // Restore user data to UI immediately
            const userData = {
              uid: result.firebaseUser.uid,
              email: result.firebaseUser.email,
              displayName: result.firebaseUser.displayName,
              photoURL: result.firebaseUser.photoURL,
            };
            setUser(userData);
            setIsSignedIn(true);
            
            // Verify the user is still authenticated with Firebase
            // The onAuthStateChanged listener will update if needed
            console.log("[HOME] Restored user from storage:", userData.email);
          }
        });
      }
    };

    restoreAuthState();
  }, []);


  const handleSignIn = async () => {
    setIsSigningIn(true);
    setError(null);
    
    try {
      console.log("[HOME] Starting Google sign in via Chrome Identity...");
      
      // Step 1: Get Google OAuth token from Chrome Identity
      chrome.runtime.sendMessage({ action: "signIn" }, async (response) => {
        if (chrome.runtime.lastError) {
          setIsSigningIn(false);
          console.error("[HOME] Chrome message error:", chrome.runtime.lastError);
          setError(chrome.runtime.lastError.message);
          return;
        }

        if (response && response.error) {
          setIsSigningIn(false);
          console.error("[HOME] Sign-in error from background:", response.error);
          setError(response.error);
          return;
        }

        if (!response || !response.user || !response.accessToken) {
          setIsSigningIn(false);
          setError("No user data or access token received");
          return;
        }

        // Step 2: Exchange OAuth token for Firebase custom token via backend
        try {
          console.log("[HOME] Exchanging OAuth token for Firebase custom token...");
          
          const exchangeResponse = await fetch(API_ENDPOINTS.EXCHANGE_OAUTH_TOKEN, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              oauthToken: response.accessToken,
              email: response.user.email,
            }),
          });

          if (!exchangeResponse.ok) {
            const errorData = await exchangeResponse.json().catch(() => ({ error: "Unknown error" }));
            const errorMessage = errorData.message || errorData.error || "Failed to exchange token";
            
            // Provide helpful error message for permission issues
            if (errorMessage.includes("permission") || errorMessage.includes("403")) {
              setError("Backend needs Firebase permissions. Check server logs for details.");
            } else {
              setError(errorMessage);
            }
            setIsSigningIn(false);
            return;
          }

          const exchangeData = await exchangeResponse.json();
          console.log("[HOME] Firebase custom token received");

          // Step 3: Sign in to Firebase with custom token
          const firebaseUserCredential = await signInWithCustomToken(auth, exchangeData.customToken);
          const firebaseUser = firebaseUserCredential.user;
          
          console.log("[HOME] Firebase authentication successful:", firebaseUser.email);
          console.log("[HOME] User should now appear in Firebase Auth console");

          // The onAuthStateChanged listener will handle updating the UI and storing to Chrome storage
          setIsSigningIn(false);
        } catch (firebaseError) {
          console.error("[HOME] Firebase authentication error:", firebaseError);
          setError(firebaseError.message || "Failed to authenticate with Firebase");
          setIsSigningIn(false);
        }
      });
    } catch (error) {
      console.error("[HOME] Sign in error:", error);
      setError(error.message || 'Failed to sign in. Please try again.');
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    try {
      // Sign out from Firebase
      await firebaseSignOut(auth);
      console.log("[HOME] Signed out from Firebase");
      
      // Clear Chrome storage
      if (typeof chrome !== "undefined" && chrome.storage) {
        await chrome.storage.local.remove(["firebaseUser", "firebaseAuthToken", "user", "googleAccessToken"]);
      }

      // Clear local state
      setUser(null);
      setIsSignedIn(false);
      setRedFlags(null);
      setUploadedImages([]);
      setError(null);
      console.log("[HOME] Sign out successful");
    } catch (error) {
      console.error("[HOME] Sign out error:", error);
      setError('Failed to sign out. Please try again.');
    }
  };

  // Get user data from Chrome Identity user
  const userData = user ? {
    name: user.displayName || user.name || 'User',
    email: user.email || '',
    avatar: user.photoURL || user.picture || `https://ui-avatars.com/api/?name=${encodeURIComponent(user.displayName || user.name || 'User')}&background=random`
  } : null;

  const handleFileSelect = (files) => {
    const imageFiles = Array.from(files).filter(file => file.type.startsWith('image/'));
    
    if (imageFiles.length === 0) {
      return;
    }

    // TODO: Get actual user plan from Firestore/subscription data
    // For now, defaulting to Free plan - Free plan allows only 1 image
    const userPlan = "Free"; // This should come from user subscription data
    
    // Free plan limitation: only 1 image allowed
    if (userPlan === "Free" && imageFiles.length > 1) {
      setError(`Free plan allows only 1 image per analysis. You selected ${imageFiles.length} images. Please select only 1 image or upgrade to Premium/Pro for multiple images.`);
      // Reset file input
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      return;
    }

    if (imageFiles.length > 0) {
      setUploadedImages(imageFiles);
      processImages(imageFiles);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    const files = e.dataTransfer.files;
    handleFileSelect(files);
  };


  const processImages = useCallback(async (images) => {
    setIsProcessing(true);
    setError(null);
    setRedFlags(null);

    try {
      // Get userId from Firebase user or generate test ID
      const userId = user?.uid || null;
      
      // Call the API endpoint
      const result = await createJob(images, userId);
      
      // Check if we got valid red flags data
      if (result && result.flags && Array.isArray(result.flags)) {
        setRedFlags({
          totalFlags: result.totalFlags || result.flags.length,
          severity: result.severity || 'Medium',
          flags: result.flags,
          jobId: result.job_id, // Store job ID for reference
          hasConversation: result.hasConversation !== false, // Default to true
          message: result.message || null, // Message if no conversation found
        });
      } else {
        throw new Error('Invalid response format from server');
      }
    } catch (error) {
      console.error('Error processing images:', error);
      setError(error.message || 'Failed to analyze images. Please try again.');
      
      // Optionally fall back to hardcoded data for testing
      // setRedFlags(hardcodedRedFlags);
    } finally {
      setIsProcessing(false);
    }
  }, [user]);

  // Handle paste events globally
  useEffect(() => {
    const handlePaste = (e) => {
      if (!isSignedIn || isProcessing || redFlags) return;
      
      const items = e.clipboardData?.items;
      if (items) {
        const imageFiles = [];
        for (let i = 0; i < items.length; i++) {
          if (items[i].type.startsWith('image/')) {
            const file = items[i].getAsFile();
            imageFiles.push(file);
          }
        }
        if (imageFiles.length > 0) {
          // TODO: Get actual user plan from Firestore/subscription data
          const userPlan = "Free"; // This should come from user subscription data
          
          // Free plan limitation: only 1 image allowed
          if (userPlan === "Free" && imageFiles.length > 1) {
            setError(`Free plan allows only 1 image per analysis. You pasted ${imageFiles.length} images. Please paste only 1 image or upgrade to Premium/Pro for multiple images.`);
            return;
          }
          
          setUploadedImages(imageFiles);
          processImages(imageFiles);
        }
      }
    };

    document.addEventListener('paste', handlePaste);
    return () => {
      document.removeEventListener('paste', handlePaste);
    };
  }, [isSignedIn, isProcessing, redFlags, processImages]);

  const handleFileInputChange = (e) => {
    if (e.target.files.length > 0) {
      handleFileSelect(e.target.files);
    }
  };

  if (!isSignedIn) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="text-center">
          <div className="mb-6">
            <svg className="mx-auto h-12 w-12" viewBox="0 0 512.000000 512.000000" preserveAspectRatio="xMidYMid meet">
              <g transform="translate(0.000000,512.000000) scale(0.100000,-0.100000)" fill="#EF4444" stroke="none">
                <path d="M2240 5105 c-559 -73 -1054 -310 -1452 -694 -152 -146 -257 -271
-363 -431 -229 -346 -360 -700 -411 -1110 -17 -134 -19 -459 -3 -598 57 -532
296 -1054 663 -1452 389 -422 892 -693 1481 -797 147 -26 654 -26 808 0 408
69 775 221 1103 458 87 63 130 99 283 234 42 38 202 220 263 300 132 175 285
454 362 665 43 118 90 299 118 450 26 145 37 562 18 722 -135 1174 -1060 2109
-2230 2253 -150 18 -501 18 -640 0z m1347 -761 c19 -10 41 -27 49 -40 22 -33
324 -1236 324 -1290 0 -65 -40 -103 -140 -133 -41 -13 -184 -70 -318 -127
-441 -189 -580 -209 -842 -122 -91 31 -103 32 -255 33 -156 0 -163 -1 -255
-33 -101 -35 -210 -94 -314 -168 l-64 -46 189 -750 c104 -413 189 -765 189
-782 0 -71 -75 -134 -147 -123 -53 9 -90 42 -107 95 -40 124 -738 2922 -738
2956 1 72 77 135 147 122 39 -8 91 -47 100 -76 4 -11 11 -20 16 -20 6 0 101
36 212 79 446 174 588 198 874 149 98 -17 171 -22 308 -22 207 -1 292 14 403
69 87 44 134 84 182 154 57 85 116 108 187 75z"/>
                <path d="M3410 3920 c-62 -41 -171 -86 -277 -113 -79 -20 -112 -22 -313 -22
-186 1 -247 5 -353 23 -70 12 -152 22 -181 22 -123 0 -264 -40 -591 -167 -99
-39 -188 -73 -198 -77 -14 -4 -17 -12 -11 -28 3 -12 54 -212 113 -444 l106
-421 50 34 c207 140 487 224 698 209 114 -9 178 -21 294 -57 71 -21 116 -29
173 -29 131 0 189 19 620 205 l135 58 -105 419 c-58 230 -107 418 -110 418 -3
0 -25 -14 -50 -30z"/>
              </g>
            </svg>
          </div>
          <h1 className="text-2xl font-bold mb-4">Red Flags Detector</h1>
          <p className="text-neutral-600 mb-6">Sign in with Google to analyze chat red flags</p>
          <button
            onClick={handleSignIn}
            disabled={isSigningIn}
            className="flex items-center justify-center gap-3 px-6 py-3 bg-white border border-gray-300 rounded-lg shadow-sm hover:bg-gray-50 transition-colors mx-auto disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSigningIn ? (
              <>
                <div className="w-5 h-5 border-2 border-gray-300 border-t-blue-500 rounded-full animate-spin"></div>
                <span className="text-gray-700 font-medium">Signing in...</span>
              </>
            ) : (
              <>
                <svg className="w-5 h-5" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                </svg>
                <span className="text-gray-700 font-medium">Sign in with Google</span>
              </>
            )}
          </button>
          {error && (
            <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-sm text-red-800">{error}</p>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen p-6">
      {/* View Jobs Link */}
      {/* {isSignedIn && (
        <div className="mb-4 text-right">
          <Link
            to="/jobs"
            className="text-sm text-blue-600 hover:text-blue-800 underline inline-flex items-center gap-1"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            View My Jobs
          </Link>
        </div>
      )} */}

      {/* Upload Area */}
      {!redFlags && (
        <div
          ref={dropZoneRef}
          onDrop={handleDrop}
          onDragOver={(e) => e.preventDefault()}
          className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center hover:border-blue-400 transition-colors cursor-pointer mb-6"
          onClick={() => fileInputRef.current?.click()}
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*"
            onChange={handleFileInputChange}
            className="hidden"
          />
          <svg className="mx-auto h-12 w-12 text-gray-400 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
          <h3 className="text-lg font-semibold mb-2">Upload Chat Screenshot Images</h3>
          <p className="text-sm text-gray-600 mb-2">
            Drag and drop images, paste from clipboard, or click to upload.
          </p>
          <p className="text-xs text-gray-500">
            Analyze conversations for psychological red flags
          </p>
        </div>
      )}

      {/* Report Bug and Request Feature Buttons */}
      {!redFlags && (
        <div className="flex flex-col sm:flex-row gap-3 mb-6">
          <button
            onClick={() => window.open('https://docs.google.com/forms/d/e/1FAIpQLSdsCWIr-wHB5CyRMvLRrkPt-cwPyv5odCjsfwcEmsDdOLjh-A/viewform?usp=publish-editor', '_blank')}
            className="flex-1 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg font-medium transition-colors flex items-center justify-center gap-2"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            Report a Bug
          </button>
          <button
            onClick={() => window.open('https://docs.google.com/forms/d/e/1FAIpQLSc_oZlybCi7EFbCt8mXgEZK-Vjjkct_ViUG0p7Hx0qcWXDm4w/viewform?usp=publish-editor', '_blank')}
            className="flex-1 px-4 py-2 bg-blue-100 hover:bg-blue-200 text-blue-700 rounded-lg font-medium transition-colors flex items-center justify-center gap-2"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
            </svg>
            Request New Feature
          </button>
        </div>
      )}

      {/* Error State */}
      {error && !isProcessing && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
          <div className="flex items-center gap-2 mb-2">
            <svg className="w-5 h-5 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <h3 className="text-red-800 font-semibold">Error</h3>
          </div>
          <p className="text-red-700 text-sm">{error}</p>
          <button
            onClick={() => setError(null)}
            className="mt-3 text-sm text-red-600 hover:text-red-800 underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Processing State */}
      {isProcessing && (
        <div className="text-center py-12">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mb-4"></div>
          <p className="text-gray-600">Analyzing conversation for red flags...</p>
          <p className="text-gray-500 text-sm mt-2">This may take a few moments</p>
        </div>
      )}

      {/* Red Flags Results */}
      {redFlags && !isProcessing && (
        <div className="space-y-6">
          {/* No Conversation Message */}
          {redFlags.hasConversation === false && redFlags.message && (
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-2">
                <svg className="w-5 h-5 text-yellow-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
                <h3 className="text-yellow-800 font-semibold">No Conversation Detected</h3>
              </div>
              <p className="text-yellow-700 text-sm">{redFlags.message}</p>
            </div>
          )}

          {/* Summary */}
          <div className={`border rounded-lg p-4 ${redFlags.totalFlags > 0 ? 'bg-red-50 border-red-200' : 'bg-gray-50 border-gray-200'}`}>
            <div className="flex items-center justify-between mb-2">
              <h2 className={`text-xl font-bold ${redFlags.totalFlags > 0 ? 'text-red-800' : 'text-gray-800'}`}>
                {redFlags.totalFlags > 0 ? 'Red Flags Detected' : 'No Red Flags Found'}
              </h2>
              {redFlags.totalFlags > 0 && (
                <span className="px-3 py-1 bg-red-200 text-red-800 rounded-full text-sm font-semibold">
                  {redFlags.totalFlags} Found
                </span>
              )}
            </div>
            {redFlags.totalFlags > 0 && (
              <p className="text-sm text-red-700">
                Severity: <span className="font-semibold">{redFlags.severity}</span>
              </p>
            )}
            {redFlags.totalFlags === 0 && (
              <p className="text-sm text-gray-600">
                No red flags were detected in the conversation.
              </p>
            )}
          </div>

          {/* Uploaded Images Preview */}
          {uploadedImages.length > 0 && (
            <div className="mb-6">
              <h3 className="text-sm font-semibold mb-2 text-gray-700">Uploaded Images ({uploadedImages.length})</h3>
              <div className="flex gap-2 flex-wrap">
                {uploadedImages.map((img, idx) => (
                  <div key={idx} className="w-20 h-20 border rounded overflow-hidden">
                    <img 
                      src={URL.createObjectURL(img)} 
                      alt={`Upload ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Individual Flags */}
          <div className="space-y-4">
            {redFlags.flags.map((flag) => (
              <div key={flag.id} className="border border-red-200 rounded-lg p-4 bg-white shadow-sm">
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <span className="inline-block px-2 py-1 bg-red-100 text-red-800 text-xs font-semibold rounded mb-2">
                      {flag.type}
                    </span>
                    <h3 className="text-lg font-semibold text-gray-800">{flag.title}</h3>
                  </div>
                </div>
                <p className="text-sm text-gray-700 mb-3">{flag.description}</p>
                
                {flag.examples && flag.examples.length > 0 && (
                  <div className="mb-3">
                    <p className="text-xs font-semibold text-gray-600 mb-1">Examples:</p>
                    <ul className="list-disc list-inside text-xs text-gray-600 space-y-1">
                      {flag.examples.map((example, idx) => (
                        <li key={idx} className="italic">"{example}"</li>
                      ))}
                    </ul>
                  </div>
                )}
                
                <div className="mt-3 pt-3 border-t border-gray-200">
                  <p className="text-xs font-semibold text-gray-600 mb-1">Psychology:</p>
                  <p className="text-xs text-gray-700 leading-relaxed">{flag.psychology}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Action Buttons */}
          <div className="flex gap-3">
          <button
            onClick={() => {
              setRedFlags(null);
              setUploadedImages([]);
              setError(null);
            }}
              className="flex-1 py-2 px-4 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-colors font-medium"
          >
            Analyze New Conversation
          </button>
            {isSignedIn && (
              <Link
                to="/jobs"
                className="flex-1 py-2 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors font-medium text-center"
              >
                View All Jobs
              </Link>
            )}
          </div>
        </div>
      )}

      {/* Feedback Modal for First-Time Users */}
      {showFeedbackModal && user && (
        <FeedbackModal
          isOpen={showFeedbackModal}
          onClose={() => setShowFeedbackModal(false)}
          userId={user.uid}
          userEmail={user.email}
          userDisplayName={user.displayName}
        />
      )}
    </div>
  );
}

export default Home;