// Background service worker for Chrome extension

console.log("[BACKGROUND] Service worker initialized");

// Handle side panel opening
chrome.action.onClicked.addListener((tab) => {
  chrome.sidePanel.open({ tabId: tab.id });
});

// Listen for messages from side panel
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  console.log("[BACKGROUND] Received message:", request);

  if (request.action === "signIn") {
    handleSignIn(sendResponse);
    return true; // Indicates we will send a response asynchronously
  }

  if (request.action === "signOut") {
    handleSignOut(sendResponse);
    return true;
  }
});

async function handleSignIn(sendResponse) {
  try {
    console.log("[BACKGROUND] Starting Google sign-in...");

    // Use launchWebAuthFlow which works in both Chrome and Edge
    let token;
    
    // Try getAuthToken first for Chrome (faster if it works)
    try {
      token = await new Promise((resolve, reject) => {
        chrome.identity.getAuthToken({ interactive: true }, (token) => {
          if (chrome.runtime.lastError) {
            reject(new Error(chrome.runtime.lastError.message));
          } else {
            resolve(token);
          }
        });
      });
      console.log("[BACKGROUND] OAuth token obtained via getAuthToken");
    } catch (error) {
      // Fallback to launchWebAuthFlow (works in both Chrome and Edge)
      console.log("[BACKGROUND] getAuthToken failed, using launchWebAuthFlow:", error.message);
      token = await launchWebAuthFlow();
      console.log("[BACKGROUND] OAuth token obtained via launchWebAuthFlow");
    }

    // Fetch user info from Google API
    const userInfo = await fetchUserInfo(token);

    console.log("[BACKGROUND] User info fetched:", userInfo.email);

    // Store user info and access token in Chrome storage
    chrome.storage.local.set({ 
      user: userInfo,
      googleAccessToken: token // Store token for Firebase auth
    });

    sendResponse({ user: userInfo, accessToken: token });
  } catch (error) {
    console.error("[BACKGROUND] Sign-in error:", error);
    
    // If it's a redirect_uri_mismatch error, include helpful info
    let errorMessage = error.message;
    if (error.message.includes("redirect_uri") || error.message.includes("mismatch")) {
      const redirectUrl = chrome.identity.getRedirectURL();
      const extensionId = chrome.runtime.id;
      errorMessage = `Redirect URI mismatch. Add this to Google Cloud Console:\n${redirectUrl}\nOr: chrome-extension://${extensionId}/\nOr: https://${extensionId}.chromiumapp.org/`;
      console.error("[BACKGROUND] Redirect URL needed:", redirectUrl);
      console.error("[BACKGROUND] Extension ID:", extensionId);
    }
    
    sendResponse({ error: errorMessage });
  }
}

async function launchWebAuthFlow() {
  // Get OAuth2 client ID from manifest
  const manifest = chrome.runtime.getManifest();
  const clientId = manifest.oauth2?.client_id;
  
  if (!clientId) {
    throw new Error("OAuth2 client ID not found in manifest");
  }

  // Build the OAuth URL
  const redirectUrl = chrome.identity.getRedirectURL();
  const extensionId = chrome.runtime.id;
  const scopes = manifest.oauth2?.scopes || ["openid", "email", "profile"];
  const scope = scopes.join(" ");
  
  // Log the redirect URL prominently so user can add it to Google Cloud Console
  console.log("========================================");
  console.log("[BACKGROUND] ⚠️ REDIRECT URL CONFIGURATION REQUIRED ⚠️");
  console.log("[BACKGROUND] Extension ID:", extensionId);
  console.log("[BACKGROUND] Redirect URL:", redirectUrl);
  console.log("[BACKGROUND] Alternative format (Chrome): chrome-extension://" + extensionId + "/");
  console.log("[BACKGROUND] Alternative format (Edge): https://" + extensionId + ".chromiumapp.org/");
  console.log("[BACKGROUND] Add ONE of these URLs to Google Cloud Console OAuth2 settings");
  console.log("========================================");
  
  const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?` +
    `client_id=${encodeURIComponent(clientId)}&` +
    `response_type=token&` +
    `redirect_uri=${encodeURIComponent(redirectUrl)}&` +
    `scope=${encodeURIComponent(scope)}`;

  console.log("[BACKGROUND] Launching web auth flow with redirect:", redirectUrl);

  // Launch the OAuth flow
  return new Promise((resolve, reject) => {
    chrome.identity.launchWebAuthFlow(
      {
        url: authUrl,
        interactive: true,
      },
      (responseUrl) => {
        if (chrome.runtime.lastError) {
          const errorMsg = chrome.runtime.lastError.message;
          if (errorMsg.includes("redirect_uri") || errorMsg.includes("mismatch")) {
            const redirectUrl = chrome.identity.getRedirectURL();
            const extensionId = chrome.runtime.id;
            reject(new Error(`Redirect URI mismatch. Add this to Google Cloud Console: ${redirectUrl} (or chrome-extension://${extensionId}/ or https://${extensionId}.chromiumapp.org/)`));
          } else {
            reject(new Error(errorMsg));
          }
          return;
        }

        if (!responseUrl) {
          reject(new Error("No response URL received"));
          return;
        }

        // Extract access token from the response URL
        // Format: redirectUrl#access_token=TOKEN&token_type=Bearer&expires_in=3600
        const urlParams = new URLSearchParams(responseUrl.split("#")[1]);
        const accessToken = urlParams.get("access_token");

        if (!accessToken) {
          reject(new Error("No access token in response"));
          return;
        }

        console.log("[BACKGROUND] Access token extracted from redirect");
        resolve(accessToken);
      }
    );
  });
}

async function fetchUserInfo(token) {
  try {
    const response = await fetch(
      `https://www.googleapis.com/oauth2/v2/userinfo?access_token=${token}`
    );

    if (!response.ok) {
      throw new Error("Failed to fetch user info");
    }

    const userData = await response.json();
    return {
      email: userData.email,
      name: userData.name,
      picture: userData.picture,
      id: userData.id,
    };
  } catch (error) {
    console.error("[BACKGROUND] Error fetching user info:", error);
    throw error;
  }
}

async function handleSignOut(sendResponse) {
  try {
    // Revoke Chrome Identity token
    chrome.identity.getAuthToken({ interactive: false }, (token) => {
      if (token && chrome.identity.removeCachedAuthToken) {
        chrome.identity.removeCachedAuthToken({ token: token });
      }
    });

    // Clear Chrome storage
    chrome.storage.local.remove(["user", "firebaseUser"]);

    sendResponse({ success: true });
  } catch (error) {
    console.error("[BACKGROUND] Sign out error:", error);
    sendResponse({ error: error.message });
  }
}

