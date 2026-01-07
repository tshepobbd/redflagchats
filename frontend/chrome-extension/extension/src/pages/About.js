import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { auth } from '../config/firebase';
import { signOut as firebaseSignOut, onAuthStateChanged } from 'firebase/auth';
import { API_ENDPOINTS } from '../config/api';
import { db } from '../config/firebase';
import { doc, getDoc, onSnapshot } from 'firebase/firestore';

function About() {
  const [user, setUser] = useState(null);
  const [userPlan, setUserPlan] = useState("Free");
  const [loadingPlanId, setLoadingPlanId] = useState(null); // Track which plan is loading
  const [credits, setCredits] = useState(null); // User's credits
  const [loadingCredits, setLoadingCredits] = useState(true); // Loading state for credits

  // Listen for Firebase auth state changes
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      if (firebaseUser) {
        setUser({
          uid: firebaseUser.uid,
          email: firebaseUser.email,
          displayName: firebaseUser.displayName,
          photoURL: firebaseUser.photoURL,
        });
      } else {
        setUser(null);
      }
    });

    return () => unsubscribe();
  }, []);

  // Check Chrome storage for existing user on mount
  useEffect(() => {
    if (typeof chrome !== "undefined" && chrome.storage) {
      chrome.storage.local.get(["firebaseUser"], (result) => {
        if (result.firebaseUser) {
          setUser(result.firebaseUser);
        }
      });
    }
  }, []);

  // Fetch user's subscription and credits from Firestore
  useEffect(() => {
    if (!user?.uid) {
      setCredits(null);
      setLoadingCredits(false);
      return;
    }

    setLoadingCredits(true);
    const subscriptionRef = doc(db, 'Subscriptions', user.uid);

    // Use onSnapshot for real-time updates
    const unsubscribe = onSnapshot(
      subscriptionRef,
      (snapshot) => {
        if (snapshot.exists()) {
          const subscriptionData = snapshot.data();
          setCredits(subscriptionData.credits || 0);
          
          // Update user plan based on subscription
          if (subscriptionData.planId) {
            const planId = subscriptionData.planId.toLowerCase();
            if (planId === 'premium') {
              setUserPlan('Premium');
            } else if (planId === 'pro') {
              setUserPlan('Pro');
            } else {
              setUserPlan('Free');
            }
          }
        } else {
          // No subscription found, default to Free plan
          setCredits(0);
          setUserPlan('Free');
        }
        setLoadingCredits(false);
      },
      (error) => {
        console.error('[ABOUT] Error fetching subscription:', error);
        setCredits(null);
        setLoadingCredits(false);
      }
    );

    return () => unsubscribe();
  }, [user?.uid]);

  const handleSignOut = async () => {
    try {
      await firebaseSignOut(auth);
      if (typeof chrome !== "undefined" && chrome.storage) {
        await chrome.storage.local.remove(["firebaseUser", "firebaseAuthToken", "user", "googleAccessToken"]);
      }
      setUser(null);
      console.log("Signed out successfully");
    } catch (error) {
      console.error("Sign out error:", error);
    }
  };

  const userData = user ? {
    name: user.displayName || 'User',
    email: user.email || '',
    avatar: user.photoURL || `https://ui-avatars.com/api/?name=${encodeURIComponent(user.displayName || 'User')}&background=random`
  } : null;

  // Hardcoded product IDs (matching DodoPayments dashboard)
  const PRODUCT_IDS = {
    PREMIUM: "pdt_0NVieCBXxvhdh1qNhv3ZZ", // RedFlag Premium (more expensive - $7/month)
    PRO: "pdt_0NVidxy5zUXtw4otKUpPG", // RedFlag Pro (cheaper - $4/month)
  };

  const plans = [
    {
      id: "free",
      name: "Free",
      price: 0,
      priceDisplay: "Free",
      productId: null,
      credits: 100,
      creditsDisplay: "100 credits/month",
      features: [
        "Basic red flag detection",
        "1 image per analysis",
        "Standard support"
      ],
      current: userPlan === "Free"
    },
    {
      id: "premium",
      name: "Premium",
      price: 7, // Swapped: Premium is now more expensive
      priceDisplay: "$7 USD/month",
      productId: PRODUCT_IDS.PREMIUM,
      credits: 500,
      creditsDisplay: "500 credits/month",
      features: [
        "Advanced red flag detection",
        "Unlimited analysis",
        "Priority support",
        "Detailed psychology insights",
        "Export reports"
      ],
      current: userPlan === "Premium"
    },
    {
      id: "pro",
      name: "Pro",
      price: 4, // Swapped: Pro is now cheaper
      priceDisplay: "$4 USD/month",
      productId: PRODUCT_IDS.PRO,
      credits: 300,
      creditsDisplay: "300 credits/month",
      features: [
        "All Premium features",
        "AI-powered conversation analysis",
        "Real-time alerts",
        "Custom red flag patterns",
        "24/7 priority support",
        "Advanced analytics dashboard"
      ],
      current: userPlan === "Pro"
    }
  ];

  const handlePlanChange = async (planId) => {
    if (planId === "free") {
      setUserPlan("Free");
      alert("You're already on the Free plan!");
      return;
    }

    const plan = plans.find(p => p.id === planId);
    if (!plan || !plan.productId) {
      alert("Invalid plan selected");
      return;
    }

    if (!user || !user.uid || !user.email || !user.displayName) {
      alert("Please sign in to upgrade your plan");
      return;
    }

    // Set loading state
    setLoadingPlanId(planId);

    try {
      // Get Firebase ID token for authentication
      const idToken = await auth.currentUser?.getIdToken();
      if (!idToken) {
        alert("Please sign in to upgrade your plan");
        setLoadingPlanId(null);
        return;
      }

      // Call checkout endpoint
      const response = await fetch(API_ENDPOINTS.CHECKOUT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          email: user.email,
          uid: user.uid,
          name: user.displayName || user.email,
          productId: plan.productId,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to create checkout");
      }

      const checkoutData = await response.json();
      
      // Open checkout URL in new tab
      if (checkoutData.checkout_url) {
        window.open(checkoutData.checkout_url, "_blank");
      } else {
        alert("Checkout created but no URL returned");
      }
    } catch (error) {
      console.error("[CHECKOUT] Error:", error);
      alert(`Failed to create checkout: ${error.message}`);
    } finally {
      // Reset loading state
      setLoadingPlanId(null);
    }
  };

  const getPlanBadgeColor = (plan) => {
    if (plan === "Free") return "bg-gray-100 text-gray-800";
    if (plan === "Premium") return "bg-blue-100 text-blue-800";
    if (plan === "Pro") return "bg-purple-100 text-purple-800";
    return "bg-gray-100 text-gray-800";
  };

  return (
    <div className="min-h-screen p-4 sm:p-6">
      <div className="flex items-center gap-4 mb-4 sm:mb-6">
        <Link
          to="/"
          className="flex items-center justify-center w-10 h-10 rounded-lg hover:bg-gray-100 transition-colors"
          aria-label="Back to Home"
        >
          <svg className="w-6 h-6 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </Link>
        <h1 className="text-xl sm:text-2xl font-bold">Profile</h1>
      </div>

      {/* User Profile Section */}
      {userData && (
        <div className="mb-6">
          <div className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <img 
                  src={userData.avatar} 
                  alt={userData.name}
                  className="w-12 h-12 sm:w-14 sm:h-14 rounded-full flex-shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <h2 className="text-base sm:text-lg font-semibold text-gray-800 truncate">{userData.name}</h2>
                  <p className="text-xs sm:text-sm text-gray-600 truncate">{userData.email}</p>
                </div>
              </div>
              <button
                onClick={handleSignOut}
                className="text-xs sm:text-sm text-red-600 hover:text-red-800 px-3 py-1.5 sm:px-4 sm:py-2 rounded-lg hover:bg-red-50 transition-colors whitespace-nowrap flex-shrink-0"
              >
                Sign Out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Current Plan Section */}
      <div className="mb-6 sm:mb-8">
        <div className="bg-white border border-gray-200 rounded-lg p-4 sm:p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-semibold text-gray-800 mb-2">Current Plan</h2>
              <span className={`inline-block px-3 py-1 rounded-full text-sm font-semibold ${getPlanBadgeColor(userPlan)}`}>
                {userPlan}
              </span>
            </div>
            {userPlan !== "Free" && (
              <div className="text-right">
                <p className="text-sm text-gray-600">Billing Cycle</p>
                <p className="text-sm font-semibold text-gray-800">Monthly</p>
              </div>
            )}
          </div>
          {/* Credits Display */}
          <div className="mt-4 pt-4 border-t border-gray-200">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-gray-700">Credits:</span>
              {loadingCredits ? (
                <div className="flex items-center gap-2">
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-gray-600"></div>
                  <span className="text-sm text-gray-500">Loading...</span>
                </div>
              ) : (
                <span className="text-lg font-bold text-gray-900">
                  {credits !== null ? credits.toLocaleString() : '0'}
                </span>
              )}
            </div>
          </div>

          {userPlan === "Free" && (
            <p className="text-sm text-gray-600 mt-4">
              Free plan allows 1 image per analysis. Upgrade to unlock multiple images and advanced features.
            </p>
          )}
          {userPlan !== "Free" && (
            <p className="text-sm text-gray-600 mt-4">
              Your {userPlan} subscription is active. Manage your subscription below.
            </p>
          )}
        </div>
      </div>

      {/* Manage Subscription Section */}
      <div className="mb-6">
        <h2 className="text-lg sm:text-xl font-semibold mb-3 sm:mb-4">Manage Subscription</h2>
        <p className="text-xs sm:text-sm text-gray-600 mb-4 sm:mb-6">Choose a plan that works best for you</p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
          {plans.map((plan) => (
            <div
              key={plan.id}
              className={`border-2 rounded-lg p-4 sm:p-6 transition-all ${
                plan.current
                  ? "border-blue-500 bg-blue-50"
                  : "border-gray-200 hover:border-gray-300 bg-white"
              } ${plan.id === "pro" ? "relative" : ""}`}
            >
              {plan.id === "pro" && (
                <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
                  <span className="bg-purple-500 text-white text-xs font-semibold px-3 py-1 rounded-full">
                    Most Popular
                  </span>
                </div>
              )}
              
              <div className="text-center mb-4">
                <h3 className="text-xl font-bold text-gray-800 mb-2">{plan.name}</h3>
                <div className="mb-2">
                  <span className="text-3xl font-bold text-gray-900">{plan.priceDisplay}</span>
                  {plan.price > 0 && (
                    <span className="text-sm text-gray-600">/month</span>
                  )}
                </div>
                <div className="mb-4">
                  <span className="inline-block px-3 py-1 bg-green-100 text-green-800 rounded-full text-sm font-semibold">
                    {plan.creditsDisplay}
                  </span>
                </div>
                {plan.current && (
                  <span className="inline-block px-3 py-1 bg-blue-100 text-blue-800 rounded-full text-xs font-semibold mb-4">
                    Current Plan
                  </span>
                )}
              </div>

              <ul className="space-y-2 mb-6">
                {plan.features.map((feature, index) => (
                  <li key={index} className="flex items-start">
                    <svg
                      className="w-5 h-5 text-green-500 mr-2 flex-shrink-0 mt-0.5"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M5 13l4 4L19 7"
                      />
                    </svg>
                    <span className="text-sm text-gray-700">{feature}</span>
                  </li>
                ))}
              </ul>

              <button
                onClick={() => handlePlanChange(plan.id)}
                disabled={plan.current || loadingPlanId === plan.id}
                className={`w-full py-2 px-4 rounded-lg font-semibold transition-colors flex items-center justify-center gap-2 ${
                  plan.current || loadingPlanId === plan.id
                    ? "bg-gray-200 text-gray-500 cursor-not-allowed"
                    : plan.id === "pro"
                    ? "bg-purple-600 hover:bg-purple-700 text-white"
                    : plan.id === "premium"
                    ? "bg-blue-600 hover:bg-blue-700 text-white"
                    : "bg-gray-600 hover:bg-gray-700 text-white"
                }`}
              >
                {loadingPlanId === plan.id ? (
                  <>
                    <svg
                      className="animate-spin h-4 w-4 text-current"
                      xmlns="http://www.w3.org/2000/svg"
                      fill="none"
                      viewBox="0 0 24 24"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      ></circle>
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                      ></path>
                    </svg>
                    <span>Loading...</span>
                  </>
                ) : plan.current ? (
                  "Current Plan"
                ) : plan.price === 0 ? (
                  "Downgrade"
                ) : (
                  "Upgrade"
                )}
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Subscription Info */}
      {/* <div className="mt-8 bg-gray-50 border border-gray-200 rounded-lg p-6">
        <h3 className="text-lg font-semibold mb-4">Subscription Details</h3>
        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-gray-600">Plan:</span>
            <span className="font-semibold text-gray-800">{userPlan}</span>
          </div>
          {userPlan !== "Free" && (
            <>
              <div className="flex justify-between">
                <span className="text-gray-600">Price:</span>
                <span className="font-semibold text-gray-800">
                  ${plans.find(p => p.name === userPlan)?.price} USD/month
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Status:</span>
                <span className="font-semibold text-green-600">Active</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Next Billing Date:</span>
                <span className="font-semibold text-gray-800">
                  {new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toLocaleDateString()}
                </span>
              </div>
            </>
          )}
          <div className="flex justify-between">
            <span className="text-gray-600">Credits:</span>
            {loadingCredits ? (
              <div className="w-5 h-5 border-2 border-gray-300 border-t-blue-500 rounded-full animate-spin"></div>
            ) : (
              <span className="font-semibold text-gray-800">
                {credits !== null ? credits.toLocaleString() : '0'}
              </span>
            )}
          </div>
        </div>
      </div> */}

     
    </div>
  );
}

export default About;
