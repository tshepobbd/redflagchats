import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";

const Popup = () => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  console.log("[POPUP] React component initialized"); 
  // Fetch user state from Chrome storage on component mount
  // useEffect(() => {
  //   console.log("[POPUP] Fetching user state from Chrome storage...");
  //   chrome.storage.local.get(["user"], (result) => {
  //     console.log("[POPUP] Retrieved user from storage:", result.user);
  //     setUser(result.user);
  //   });
  // }, []);

  useEffect(() => {
    // Open a new tab with tab.html when popup opens
    chrome.tabs.create({
      url: chrome.runtime.getURL("tab.html")
    });
    // Close the popup after opening the tab
    window.close();
  }, []);

  const handleSignIn = () => {
    console.log("[POPUP] Sign-in button clicked");
    setLoading(true);
    setError(null);

    chrome.runtime.sendMessage({ action: "signIn" }, (response) => {
      console.log("[POPUP] Received sign-in response:", response);
      setLoading(false);

      if (response.user) {
        console.log("[POPUP] Sign-in successful, storing user and updating UI");
        chrome.storage.local.set({ user: response.user });
        setUser(response.user);
      } else if (response.error) {
        console.error("[POPUP] Sign-in failed:", response.error);
        setError(response.error);
      }
    });
  };

  const handleSignOut = () => {
    console.log("[POPUP] Sign-out button clicked");
    console.log("[POPUP] Logging out user...");

    chrome.storage.local.remove("user", () => {
      console.log("[POPUP] User logged out and removed from storage");
    });
    setUser(null);
  };

  const handleOpenTab = () => {
    console.log("[POPUP] Tab button clicked");
    chrome.runtime.sendMessage({ action: "openTab" }, (response) => {
      console.log("[POPUP] Received open tab response:", response);
      if (response.success) {
        console.log("[POPUP] Tab opened successfully");
        // Close the popup after opening the tab
        window.close();
      } else if (response.error) {
        console.error("[POPUP] Failed to open tab:", response.error);
        setError(response.error);
      }
    });
  };

  const containerStyle = {
    width: "100%",
    height: "100%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "20px",
    boxSizing: "border-box",
  };

  const cardStyle = {
    background: "white",
    borderRadius: "16px",
    padding: "32px",
    boxShadow: "0 8px 32px rgba(0, 0, 0, 0.1)",
    textAlign: "center",
    maxWidth: "320px",
    width: "100%",
  };

  const titleStyle = {
    fontSize: "24px",
    fontWeight: "700",
    color: "#1a1a1a",
    marginBottom: "8px",
  };

  const subtitleStyle = {
    fontSize: "14px",
    color: "#666",
    marginBottom: "32px",
  };

  const buttonStyle = {
    width: "100%",
    padding: "12px 24px",
    borderRadius: "8px",
    border: "none",
    fontSize: "16px",
    fontWeight: "600",
    cursor: "pointer",
    transition: "all 0.2s ease",
    marginBottom: "12px",
  };

  const primaryButtonStyle = {
    ...buttonStyle,
    background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
    color: "white",
  };

  const secondaryButtonStyle = {
    ...buttonStyle,
    background: "#f8f9fa",
    color: "#666",
    border: "1px solid #e9ecef",
  };

  const userInfoStyle = {
    fontSize: "14px",
    color: "#666",
    marginBottom: "24px",
    padding: "12px",
    background: "#f8f9fa",
    borderRadius: "8px",
  };

  const errorStyle = {
    color: "#dc3545",
    fontSize: "14px",
    marginTop: "12px",
  };

  const loadingStyle = {
    color: "#666",
    fontSize: "14px",
    marginTop: "12px",
  };

  return (
    <div style={containerStyle}>
      <div style={cardStyle}>
        <h1 style={titleStyle}>Chrome Extension</h1>
        <p style={subtitleStyle}>Google Authentication Demo</p>

        {user ? (
          <>
            <div style={userInfoStyle}>Signed in as: {user.email}</div>
            <button
              style={primaryButtonStyle}
              onClick={handleOpenTab}
              onMouseOver={(e) => {
                e.target.style.transform = "translateY(-2px)";
                e.target.style.boxShadow =
                  "0 4px 16px rgba(102, 126, 234, 0.4)";
              }}
              onMouseOut={(e) => {
                e.target.style.transform = "translateY(0)";
                e.target.style.boxShadow = "none";
              }}
            >
              Open Tab
            </button>
            <button
              style={secondaryButtonStyle}
              onClick={handleSignOut}
              onMouseOver={(e) => {
                e.target.style.background = "#e9ecef";
              }}
              onMouseOut={(e) => {
                e.target.style.background = "#f8f9fa";
              }}
            >
              Sign Out
            </button>
          </>
        ) : (
          <>
            <div style={userInfoStyle}>Not signed in</div>
            <button
              style={primaryButtonStyle}
              onClick={handleSignIn}
              disabled={loading}
              onMouseOver={(e) => {
                if (!loading) {
                  e.target.style.transform = "translateY(-2px)";
                  e.target.style.boxShadow =
                    "0 4px 16px rgba(102, 126, 234, 0.4)";
                }
              }}
              onMouseOut={(e) => {
                e.target.style.transform = "translateY(0)";
                e.target.style.boxShadow = "none";
              }}
            >
              {loading ? "Signing in..." : "Sign In with Google"}
            </button>
          </>
        )}

        {error && <div style={errorStyle}>Error: {error}</div>}
        {loading && <div style={loadingStyle}>Please wait...</div>}
      </div>
    </div>
  );
};

// Initialize React app
console.log("[POPUP] Initializing React app...");
const container = document.getElementById("root");
const root = createRoot(container);
root.render(<Popup />);
