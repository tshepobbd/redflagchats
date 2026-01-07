import React, { useState, useEffect } from "react";
import { Routes, Route, Link, useNavigate, useLocation } from "react-router-dom";
import { auth, db } from "./config/firebase";
import { onAuthStateChanged } from "firebase/auth";
import { doc, getDoc, Timestamp } from "firebase/firestore";
import { refreshCredits } from "./services/api";
import Home from "./pages/Home";
import About from "./pages/About";
import Jobs from "./pages/Jobs";

function App() {
  const [activeLink, setActiveLink] = useState("Home");
  const [isSignedIn, setIsSignedIn] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  
  // Listen for Firebase auth state changes and refresh credits when sidepanel opens
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setIsSignedIn(!!firebaseUser);
      
      // When user is signed in and sidepanel opens, check and refresh credits if needed
      if (firebaseUser) {
        try {
          const userId = firebaseUser.uid;
          const CACHE_KEY = `creditCheck_${userId}`;
          const CACHE_DURATION_MS = 24 * 60 * 60 * 1000; // 24 hours - only check Firestore once per day
          
          // Step 1: Check localStorage cache first (avoid Firestore read if checked recently)
          const cachedCheck = localStorage.getItem(CACHE_KEY);
          if (cachedCheck) {
            const { timestamp, lastCreditGrant, isPaidPlan } = JSON.parse(cachedCheck);
            const cacheAge = Date.now() - timestamp;
            
            if (cacheAge < CACHE_DURATION_MS) {
              // Cache is still fresh - use cached data
              if (isPaidPlan) {
                console.log('[APP] Using cached data - user is on paid plan (skipping check)');
                return;
              }
              
              if (lastCreditGrant) {
                const lastGrantDate = new Date(lastCreditGrant);
                const now = new Date();
                const daysSinceLastGrant = (now - lastGrantDate) / (1000 * 60 * 60 * 24);
                
                if (daysSinceLastGrant < 30) {
                  console.log(`[APP] Using cached data - only ${daysSinceLastGrant.toFixed(1)} days since last grant (skipping Firestore read)`);
                  return;
                }
                // 30 days have passed - need to refresh, but we'll check Firestore to be sure
                console.log(`[APP] Cache indicates 30+ days passed - verifying with Firestore...`);
              } else {
                // No timestamp in cache - need to check Firestore
                console.log('[APP] Cache missing lastCreditGrant - checking Firestore...');
              }
            } else {
              // Cache is stale - need to refresh from Firestore
              console.log(`[APP] Cache is ${(cacheAge / (1000 * 60 * 60)).toFixed(1)} hours old - refreshing from Firestore...`);
            }
          } else {
            // No cache - first time checking
            console.log('[APP] No cache found - checking Firestore...');
          }

          // Step 2: Read from Firestore (only if cache is stale or missing)
          const subscriptionRef = doc(db, 'Subscriptions', userId);
          const subscriptionDoc = await getDoc(subscriptionRef);
          
          if (!subscriptionDoc.exists()) {
            // No subscription exists - call Lambda to create it
            console.log('[APP] No subscription found - creating default subscription...');
            await refreshCredits();
            // Cache the result
            localStorage.setItem(CACHE_KEY, JSON.stringify({
              timestamp: Date.now(),
              lastCreditGrant: null,
              isPaidPlan: false,
            }));
            return;
          }

          const subscriptionData = subscriptionDoc.data();
          const planId = subscriptionData.planId || 'free';
          const productId = subscriptionData.product_id;

          // Only check for free plan users (no product_id or planId === 'free')
          if (productId || (planId !== 'free' && planId !== null)) {
            console.log('[APP] User is on paid plan - skipping credit refresh');
            // Cache that user is on paid plan
            localStorage.setItem(CACHE_KEY, JSON.stringify({
              timestamp: Date.now(),
              lastCreditGrant: null,
              isPaidPlan: true,
            }));
            return;
          }

          // Check if 30 days have passed since last credit grant
          const lastCreditGrant = subscriptionData.lastCreditGrant;
          
          if (!lastCreditGrant) {
            // No timestamp - call Lambda to set it
            console.log('[APP] No lastCreditGrant timestamp - initializing...');
            await refreshCredits();
            // Cache the result (will be updated after Lambda call)
            localStorage.setItem(CACHE_KEY, JSON.stringify({
              timestamp: Date.now(),
              lastCreditGrant: new Date().toISOString(),
              isPaidPlan: false,
            }));
            return;
          }

          // Convert Firestore Timestamp to Date
          const lastGrantDate = lastCreditGrant.toDate ? lastCreditGrant.toDate() : new Date(lastCreditGrant.seconds * 1000);
          const now = new Date();
          const daysSinceLastGrant = (now - lastGrantDate) / (1000 * 60 * 60 * 24); // Convert to days

          // Step 3: Cache the Firestore data for future checks
          localStorage.setItem(CACHE_KEY, JSON.stringify({
            timestamp: Date.now(),
            lastCreditGrant: lastGrantDate.toISOString(),
            isPaidPlan: false,
          }));

          if (daysSinceLastGrant >= 30) {
            // 30 days have passed - call Lambda to reset credits
            console.log(`[APP] ${daysSinceLastGrant.toFixed(1)} days since last credit grant - refreshing credits...`);
            const result = await refreshCredits();
            if (result.creditsReset) {
              console.log(`[APP] Credits refreshed: ${result.newCredits} credits (was ${result.previousCredits || 0})`);
              // Update cache with new timestamp
              localStorage.setItem(CACHE_KEY, JSON.stringify({
                timestamp: Date.now(),
                lastCreditGrant: new Date().toISOString(),
                isPaidPlan: false,
              }));
            }
          } else {
            console.log(`[APP] Only ${daysSinceLastGrant.toFixed(1)} days since last credit grant - skipping Lambda call (saves costs)`);
          }
        } catch (error) {
          // Don't block the app if credit refresh fails
          console.error('[APP] Failed to check/refresh credits:', error);
        }
      }
    });

    return () => unsubscribe();
  }, []);

  // Check Chrome storage for existing Firebase user on mount
  useEffect(() => {
    if (typeof chrome !== "undefined" && chrome.storage) {
      chrome.storage.local.get(["firebaseUser"], (result) => {
        if (result.firebaseUser) {
          setIsSignedIn(true);
        }
      });
    }
  }, []);

  // Update active link based on current route
  useEffect(() => {
    if (location.pathname === "/about") {
      setActiveLink("Profile");
    } else if (location.pathname === "/jobs") {
      setActiveLink("Jobs");
    } else {
      setActiveLink("Home");
    }
  }, [location.pathname]);

  useEffect(() => {
    navigate("/");
  }, []);

  const handleLinkClick = (link) => {
    setActiveLink(link);
  };

  return (
    <div>
      {/* Only show navigation when user is signed in */}
      {isSignedIn && (
        <nav className="w-fit p-1 mx-auto my-6 border rounded-xl">
          <ul className="w-fit h-fit flex justify-center gap-2 flex-wrap">
            <Link to="/">
              <li
                onClick={() => handleLinkClick("Home")}
                className={`px-3 py-2 rounded-lg ${activeLink === "Home"
                    ? "text-sky-500 bg-sky-50"
                    : "text-black hover:text-sky-600"
                  }`}
              >
                Home
              </li>
            </Link>
            <Link to="/jobs">
              <li
                onClick={() => handleLinkClick("Jobs")}
                className={`px-3 py-2 rounded-lg ${activeLink === "Jobs"
                    ? "text-sky-500 bg-sky-50"
                    : "text-black hover:text-sky-600"
                  }`}
              >
                Jobs
              </li>
            </Link>
            <Link to="/about">
              <li
                onClick={() => handleLinkClick("Profile")}
                className={`px-3 py-2 rounded-lg ${activeLink === "Profile"
                    ? "text-sky-500 bg-sky-50"
                    : "text-black hover:text-sky-600"
                  }`}
              >
                Profile
              </li>
            </Link>
          </ul>
        </nav>
      )}

      <div className="px-6 py-4">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/jobs" element={<Jobs />} />
          <Route path="/about" element={<About />} />
        </Routes>
      </div>
    </div>
  );
}

export default App;